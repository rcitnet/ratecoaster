import { Hono } from "hono";
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { getDb } from "@ratecoaster/db";
import {
  properties,
  flightQuoteCurrent,
  rateCurrent,
  roomTypes,
  ticketPriceCurrent,
  ticketProducts,
} from "@ratecoaster/db/schema";
import {
  TripQuote,
  TripQuoteQuery,
  APH_EPIC_TICKET_SLUG,
  DESTINATION_AIRPORTS,
  UOAP_EPIC_START_DATE,
  type TripFlightEstimate,
  type TripHotelOption,
  type TripRateCode,
  type TripTicketRecommendation,
} from "@ratecoaster/shared";
import { buildBookingUrl, readCredentials } from "../collectors/flights/travelpayouts.js";
import { addDays, daysBetween, todayInTimezone } from "../collectors/framework/dates.js";
import { gateDateWindow, tierOf } from "../lib/entitlements.js";
import {
  extraAdultNightlyCents,
  guestsPerRoom,
  isAccessibleRoom,
  roomFitsGuests,
  INCLUDED_ADULTS_PER_ROOM,
  type PartyRooms,
} from "../lib/occupancy.js";

export const tripsRouter = new Hono();

export interface HotelQuoteRow {
  propertyId: string;
  propertySlug: string;
  propertyName: string;
  tier: TripHotelOption["tier"];
  includesExpressPass: boolean;
  roomTypeId: string | null;
  roomTypeName: string | null;
  maxOccupancy?: number | null;
  stayDate: string;
  nightlyCents: number;
  totalCents: number | null;
  observedAt?: Date;
}

/**
 * Build one complete, same-room quote per hotel and discard partial stays.
 *
 * Rooms the party cannot fit in are dropped, and so are accessible rooms: they
 * are held for guests who need them and stay selectable on the hotel's own page.
 */
export function summarizeHotelOptions(
  rows: HotelQuoteRow[],
  nights: number,
  rooms: number,
  party: Omit<PartyRooms, "rooms"> = { adults: 2, children: 0 }
): TripHotelOption[] {
  const partyRooms = { ...party, rooms };
  const guests = guestsPerRoom(partyRooms);
  const groups = new Map<string, HotelQuoteRow[]>();
  for (const row of rows) {
    if (isAccessibleRoom(row.roomTypeName)) continue;
    if (!roomFitsGuests({ name: row.roomTypeName, maxOccupancy: row.maxOccupancy ?? null }, guests)) {
      continue;
    }
    const key = `${row.propertyId}|${row.roomTypeId ?? "unassigned"}`;
    const current = groups.get(key) ?? [];
    current.push(row);
    groups.set(key, current);
  }

  const completeRooms: TripHotelOption[] = [];
  for (const group of groups.values()) {
    const uniqueNights = new Map(group.map((row) => [row.stayDate, row]));
    if (uniqueNights.size !== nights) continue;

    const stay = [...uniqueNights.values()];
    const first = stay[0]!;
    const nightlySum = stay.reduce((sum, row) => sum + row.nightlyCents, 0);
    const stayTotal = stay.reduce((sum, row) => sum + (row.totalCents ?? row.nightlyCents), 0);
    const extraNightly = extraAdultNightlyCents(first.propertySlug, partyRooms);
    // An unknown surcharge would make this hotel look cheaper than it is.
    if (extraNightly === null) continue;
    // Room totals already carry tax, so the surcharge is taxed at the same rate.
    const extraTotal = Math.round(extraNightly * nights * (stayTotal / nightlySum));
    completeRooms.push({
      propertySlug: first.propertySlug,
      propertyName: first.propertyName,
      tier: first.tier,
      roomTypeName: first.roomTypeName,
      roomTypeId: first.roomTypeId,
      taxIncluded: stay.every((r) => r.totalCents !== null),
      oldestCheck: stay.map((r) => r.observedAt?.toISOString()).filter(Boolean).sort()[0],
      includesExpressPass: first.includesExpressPass,
      nights,
      rooms,
      averageNightlyCents: Math.round(nightlySum / nights + extraNightly / rooms),
      subtotalCents: stayTotal * rooms + extraTotal,
    });
  }

  // Keep the least-expensive complete room at each hotel.
  const bestByProperty = new Map<string, TripHotelOption>();
  for (const option of completeRooms) {
    const current = bestByProperty.get(option.propertySlug);
    if (!current || option.subtotalCents < current.subtotalCents) {
      bestByProperty.set(option.propertySlug, option);
    }
  }
  return [...bestByProperty.values()].sort((a, b) => a.subtotalCents - b.subtotalCents);
}

export interface TicketQuoteRow {
  productSlug: string;
  productName: string;
  ticketDays: number;
  parkCount: number | null;
  guestCategory: "adult" | "child" | "senior";
  priceCents: number;
  totalCents: number | null;
}

/** True when an Epic-inclusive Annual Pass covers admission on the given date. */
export function passCoversEpicOnDate(
  rateCode: TripRateCode,
  passIncludesEpic: boolean,
  date: string
): boolean {
  return rateCode === "APH" && passIncludesEpic && date >= UOAP_EPIC_START_DATE;
}

/**
 * Pass Members with Epic Universe coverage (from Jan 4, 2027) need no separate
 * admission ticket; 2-Park / Volcano Bay passes still add 1-day Epic Universe.
 */
export function eligibleTicketRows(
  rows: TicketQuoteRow[],
  rateCode: TripRateCode,
  passIncludesEpic = false,
  startDate = UOAP_EPIC_START_DATE
): TicketQuoteRow[] {
  if (passCoversEpicOnDate(rateCode, passIncludesEpic, startDate)) return [];
  return rateCode === "APH"
    ? rows.filter((row) => row.productSlug === APH_EPIC_TICKET_SLUG)
    : rows;
}

/** Choose the closest duration, then the broadest park coverage at the best price. */
export function recommendTicket(
  rows: TicketQuoteRow[],
  tripDays: number,
  adults: number,
  children: number,
  startDate: string
): TripTicketRecommendation | null {
  const sellable = new Set(rows.filter((r) => r.guestCategory === "adult" &&
    (!children || rows.some((c) => c.productSlug === r.productSlug && c.guestCategory === "child")))
    .map((r) => r.productSlug));
  rows = rows.filter((r) => sellable.has(r.productSlug));
  const availableDurations = [...new Set(rows.map((row) => row.ticketDays))].sort((a, b) => a - b);
  const fitting = availableDurations.filter((days) => days <= tripDays);
  const targetDays = fitting.at(-1) ?? availableDurations[0];
  if (!targetDays) return null;

  const products = new Map<string, TicketQuoteRow[]>();
  for (const row of rows) {
    if (row.ticketDays !== targetDays) continue;
    const current = products.get(row.productSlug) ?? [];
    current.push(row);
    products.set(row.productSlug, current);
  }

  const candidates: TripTicketRecommendation[] = [];
  for (const productRows of products.values()) {
    const first = productRows[0]!;
    const adult = productRows.find((row) => row.guestCategory === "adult");
    const child = productRows.find((row) => row.guestCategory === "child");
    if (!adult || (children > 0 && !child)) continue;
    const adultUnitCents = adult.totalCents ?? adult.priceCents;
    const childUnitCents = child ? child.totalCents ?? child.priceCents : null;
    candidates.push({
      productSlug: first.productSlug,
      productName: first.productName,
      ticketDays: first.ticketDays,
      parkCount: first.parkCount,
      startDate,
      adultUnitCents,
      childUnitCents,
      subtotalCents: adultUnitCents * adults + (childUnitCents ?? 0) * children,
      exactDurationMatch: first.ticketDays === tripDays,
      uncoveredTripDays: Math.max(0, tripDays - first.ticketDays),
    });
  }

  candidates.sort(
    (a, b) => (b.parkCount ?? 0) - (a.parkCount ?? 0) || a.subtotalCents - b.subtotalCents
  );
  return candidates[0] ?? null;
}

/** A grand total is only honest when every component the visitor requested exists. */
export function completeTripTotal(input: {
  hotelCents: number | null;
  ticketCents: number | null;
  ticketRequired?: boolean;
  flightRequested: boolean;
  flightCents: number | null;
}): number | null {
  const components: Array<number | null> = [input.hotelCents];
  if (input.ticketRequired !== false) components.push(input.ticketCents);
  if (input.flightRequested) components.push(input.flightCents);
  return components.every((value): value is number => value !== null)
    ? components.reduce((sum, value) => sum + value, 0)
    : null;
}

export interface PlannerFareCandidate {
  origin: string;
  destination: string;
  departDate: string;
  tripLengthDays: number;
  priceCents: number;
  currency: string;
  airline: string | null;
  transfers: number | null;
  expiresAt: Date | null;
  observedAt: Date;
}

export interface PlannerFareSelection {
  row: PlannerFareCandidate;
  basis: "exact-date" | "nearby-date" | "route-baseline";
  dateDifferenceDays: number | null;
}

/**
 * Pick the most itinerary-specific recent observation available.
 *
 * Aviasales' data endpoint is sparse: many route/month searches return only a
 * few dates. Requiring an exact row made the planner empty for almost every
 * visitor. A nearby fare is still useful when its real date is disclosed; the
 * route median is the final planning-only fallback and makes no date claim.
 */
export function selectPlannerFare(
  rows: PlannerFareCandidate[],
  requestedDate: string,
  requestedNights: number,
  nearbyWindowDays = 45
): PlannerFareSelection | null {
  const newestFirst = (a: PlannerFareCandidate, b: PlannerFareCandidate) =>
    b.observedAt.getTime() - a.observedAt.getTime();

  const exact = rows
    .filter(
      (row) => row.departDate === requestedDate && row.tripLengthDays === requestedNights
    )
    .sort(newestFirst)[0];
  if (exact) return { row: exact, basis: "exact-date", dateDifferenceDays: 0 };

  const nearby = rows
    .filter((row) => row.tripLengthDays === requestedNights)
    .map((row) => ({ row, distance: Math.abs(daysBetween(requestedDate, row.departDate)) }))
    .filter(({ distance }) => distance <= nearbyWindowDays)
    .sort(
      (a, b) => a.distance - b.distance || newestFirst(a.row, b.row)
    )[0];
  if (nearby) {
    return {
      row: nearby.row,
      basis: "nearby-date",
      dateDifferenceDays: nearby.distance,
    };
  }

  if (rows.length === 0) return null;
  const byPrice = [...rows].sort(
    (a, b) => a.priceCents - b.priceCents || newestFirst(a, b)
  );
  return {
    row: byPrice[Math.floor((byPrice.length - 1) / 2)]!,
    basis: "route-baseline",
    dateDifferenceDays: null,
  };
}

/**
 * Turn a cached fare observation into the estimate shown by the planner.
 *
 * A nearby fare can inform the price, but it must never replace the visitor's
 * requested travel dates in the live-search link. Mixing those dates can create
 * an impossible itinerary (for example, returning before departure), which
 * causes Aviasales to discard the entire search.
 */
export function buildPlannerFlightEstimate(
  selected: PlannerFareSelection,
  request: {
    checkIn: string;
    checkOut: string;
    passengers: number;
    marker: string | null;
  },
  now = new Date()
): TripFlightEstimate {
  const fare = selected.row;
  return {
    origin: fare.origin,
    destination: fare.destination,
    departDate: request.checkIn,
    returnDate: request.checkOut,
    perPassengerCents: fare.priceCents,
    subtotalCents: fare.priceCents * request.passengers,
    currency: fare.currency,
    airline: selected.basis === "route-baseline" ? null : fare.airline,
    transfers: selected.basis === "route-baseline" ? null : fare.transfers,
    observedAt: fare.observedAt.toISOString(),
    basis: selected.basis,
    estimateDepartDate: selected.basis === "route-baseline" ? null : fare.departDate,
    dateDifferenceDays: selected.dateDifferenceDays,
    upstreamExpired: fare.expiresAt ? fare.expiresAt.getTime() <= now.getTime() : false,
    bookingUrl: buildBookingUrl({
      origin: fare.origin,
      destination: fare.destination,
      departDate: request.checkIn,
      returnDate: request.checkOut,
      passengers: request.passengers,
      marker: request.marker,
    }),
  };
}

function boundedEnv(name: string, fallback: number, max: number): number {
  const value = Number(process.env[name] ?? String(fallback));
  return Number.isFinite(value) && value > 0 && value <= max ? value : fallback;
}

tripsRouter.get("/quote", async (c) => {
  const parsed = TripQuoteQuery.safeParse(c.req.query());
  if (!parsed.success) {
    return c.json(
      { error: { code: "invalid_query", message: "Enter valid trip dates and party details." } },
      400
    );
  }

  const request = parsed.data;
  const today = todayInTimezone("America/New_York");
  const nights = daysBetween(request.checkIn, request.checkOut);
  if (request.checkIn < today) {
    return c.json({ error: { code: "invalid_query", message: "Check-in cannot be in the past." } }, 400);
  }
  if (nights < 1 || nights > 30) {
    return c.json(
      { error: { code: "invalid_query", message: "Trips must be between 1 and 30 nights." } },
      400
    );
  }

  const tier = tierOf(c);
  const gate = gateDateWindow(tier, today, undefined);
  const visibleThrough = gate.info.visibleThrough ?? today;
  const lastHotelNight = addDays(request.checkOut, -1);
  if (lastHotelNight > visibleThrough) {
    return c.json(
      {
        error: {
          code: "date_unavailable",
          message: `Collected pricing currently runs through ${visibleThrough}.`,
        },
      },
      400
    );
  }

  const offset = request.firstParkOffset ?? 0;
  const parkDays = request.parkDays ?? (nights + 1 - offset);
  if (offset + parkDays > nights + 1 || request.rooms > request.adults) {
    return c.json({ error: { code: "invalid_query", message: "Allow one adult per room and fit park days within your stay." } }, 400);
  }
  // Read each feed once, including the flexible dates. Every candidate uses the
  // same occupancy, duration, pass selection and pricing snapshot.
  const starts = Array.from({ length: 2 * (request.flex ?? 0) + 1 }, (_, i) =>
    addDays(request.checkIn, i - (request.flex ?? 0))
  ).filter((date) => date >= today && addDays(date, nights - 1) <= visibleThrough);
  const db = getDb();
  const hotelRows = await db
    .select({
      propertyId: properties.id,
      propertySlug: properties.slug,
      propertyName: properties.name,
      tier: properties.tier,
      includesExpressPass: properties.includesExpressPass,
      roomTypeId: rateCurrent.roomTypeId,
      roomTypeName: roomTypes.name,
      maxOccupancy: roomTypes.maxOccupancy,
      stayDate: rateCurrent.stayDate,
      nightlyCents: rateCurrent.nightlyCents,
      totalCents: rateCurrent.totalCents,
      observedAt: rateCurrent.observedAt,
    })
    .from(rateCurrent)
    .innerJoin(properties, eq(rateCurrent.propertyId, properties.id))
    .leftJoin(roomTypes, eq(rateCurrent.roomTypeId, roomTypes.id))
    .where(
      and(
        eq(properties.destination, "universal-orlando"),
        eq(properties.active, true),
        eq(rateCurrent.rateCode, request.rateCode),
        eq(rateCurrent.nights, 1),
        eq(rateCurrent.adults, 2),
        eq(rateCurrent.children, 0),
        eq(rateCurrent.available, true),
        gte(rateCurrent.stayDate, starts[0]!),
        lt(rateCurrent.stayDate, addDays(starts.at(-1)!, nights))
      )
    )
    .orderBy(asc(properties.name), asc(rateCurrent.stayDate));

  const ticketRows = await db
    .select({
      validDate: ticketPriceCurrent.validDate,
      productSlug: ticketProducts.slug,
      productName: ticketProducts.name,
      ticketDays: ticketProducts.days,
      parkCount: ticketProducts.parkCount,
      guestCategory: ticketPriceCurrent.guestCategory,
      priceCents: ticketPriceCurrent.priceCents,
      totalCents: ticketPriceCurrent.totalCents,
    })
    .from(ticketPriceCurrent)
    .innerJoin(ticketProducts, eq(ticketPriceCurrent.productId, ticketProducts.id))
    .where(
      and(
        eq(ticketProducts.destination, "universal-orlando"),
        eq(ticketProducts.active, true),
        sql`${ticketProducts.kind} <> 'express-pass'`,
        sql`${ticketProducts.days} is not null`,
        inArray(ticketPriceCurrent.validDate, starts.map((d) => addDays(d, offset))),
        eq(ticketPriceCurrent.available, true)
      )
    );

  const destinationAirport = DESTINATION_AIRPORTS["universal-orlando"];
  const now = new Date();
  const nearbyWindowDays = boundedEnv("FLIGHT_PLANNER_NEARBY_DAYS", 45, 180);
  let fareRows: PlannerFareCandidate[] = [];

  if (request.origin) {
    const maximumAgeHours = boundedEnv("FLIGHT_PLANNER_MAX_AGE_HOURS", 36, 168);
    const observedSince = new Date(now.getTime() - maximumAgeHours * 60 * 60 * 1_000);
    fareRows = await db
      .select()
      .from(flightQuoteCurrent)
      .where(
        and(
          eq(flightQuoteCurrent.origin, request.origin),
          eq(flightQuoteCurrent.destination, destinationAirport),
          eq(flightQuoteCurrent.currency, "USD"),
          gte(flightQuoteCurrent.observedAt, observedSince)
        )
      )
      .orderBy(desc(flightQuoteCurrent.observedAt))
      .limit(400);

  }
  const optionsFor = (date: string, count: number, end = addDays(date, count)) => summarizeHotelOptions(
    hotelRows.filter((r) => r.stayDate >= date && r.stayDate < end),
    count, request.rooms, request
  );
  const tripDays = nights + 1;
  function price(checkIn: string) {
    const query = { ...request, checkIn, checkOut: addDays(checkIn, nights) };
    const startDate = addDays(checkIn, offset);
    const hotelOptions = optionsFor(checkIn, nights);
    const hotel = hotelOptions[0] ?? null;
    const normalizedTicketRows: TicketQuoteRow[] = ticketRows.filter((r) => r.validDate === startDate)
      .filter(
        (row): row is typeof row & {
          ticketDays: number;
          guestCategory: "adult" | "child" | "senior";
        } => row.ticketDays !== null && row.guestCategory !== "all-ages"
      )
      .map((row) => ({ ...row, ticketDays: row.ticketDays }));
    const ticketCoveredByPass = passCoversEpicOnDate(
      request.rateCode,
      query.passIncludesEpic,
      startDate
    );
    const ticket = ticketCoveredByPass
      ? null
      : recommendTicket(
          eligibleTicketRows(
            normalizedTicketRows,
            request.rateCode,
            query.passIncludesEpic,
            startDate
          ),
          parkDays,
          query.adults,
          query.children,
          startDate
        );

    let flight: TripFlightEstimate | null = null;
    if (query.origin) {
      const selected = selectPlannerFare(
        fareRows,
        query.checkIn,
        nights,
        nearbyWindowDays
      );

      if (selected) {
        const partySize = query.adults + query.children;
        flight = buildPlannerFlightEstimate(
          selected,
          {
            checkIn: query.checkIn,
            checkOut: query.checkOut,
            passengers: partySize,
            marker: readCredentials()?.marker ?? null,
          },
          now
        );
      }
    }

    const combinedTotalCents = completeTripTotal({
      hotelCents: hotel?.subtotalCents ?? null,
      ticketCents: ticket && (query.rateCode === "APH" || ticket.exactDurationMatch) ? ticket.subtotalCents : null,
      ticketRequired: !ticketCoveredByPass,
      flightRequested: Boolean(query.origin),
      flightCents: flight?.subtotalCents ?? null,
    });

    return { query, hotel, hotelOptions, ticket, ticketCoveredByPass, flight, combinedTotalCents };
  }

  const results = starts.map(price);
  const { query, hotel, hotelOptions, ticket, ticketCoveredByPass, flight, combinedTotalCents } =
    results.find((r) => r.query.checkIn === request.checkIn)!;
  const nearby = results.flatMap((r) => r.hotel && r.combinedTotalCents !== null ? [{
    checkIn: r.query.checkIn, checkOut: r.query.checkOut, hotel: r.hotel.propertyName,
    total: r.combinedTotalCents, airfare: r.flight?.basis ?? null, ticket: r.ticket?.productName ?? null,
  }] : []).sort((a, b) => a.total - b.total);
  const splitStays = [];
  for (let i = 1; i < nights; i++) {
    const move = addDays(query.checkIn, i);
    const before = optionsFor(query.checkIn, i);
    const after = optionsFor(move, nights - i);
    for (const premiumFirst of [true, false]) {
      const first = before.find((h) => h.includesExpressPass === premiumFirst);
      const second = after.find((h) => h.includesExpressPass !== premiumFirst);
      if (first && second) splitStays.push({ first, second, move });
    }
  }
  const ticketAssumption = ticketCoveredByPass
    ? "Your Epic Universe-inclusive Annual Pass covers Universal Studios Florida, Islands of Adventure, and Epic Universe admission ($0 added for tickets). Advance Epic Universe reservations are required (up to 2 active at a time) and tier blockouts still apply."
    : request.rateCode === "APH" && query.passIncludesEpic
      ? "Epic Universe Annual Pass visits begin January 4, 2027, so this pre-launch estimate still adds one separately ticketed Epic Universe day."
      : request.rateCode === "APH"
        ? "Pass Member estimates for 2-Park or Volcano Bay passes add one separately ticketed Epic Universe day; Universal Studios Florida and Islands of Adventure are assumed to be covered by your pass."
        : "Ticket estimates use your first park day and favor broader park access. Missing admission days are excluded from complete estimates.";

  return c.json(
    TripQuote.parse({
      checkIn: request.checkIn,
      checkOut: request.checkOut,
      nights,
      tripDays,
      rooms: query.rooms,
      adults: query.adults,
      children: query.children,
      origin: query.origin ?? null,
      rateCode: request.rateCode,
      passIncludesEpic: query.passIncludesEpic,
      ticketCoveredByPass,
      hotel,
      hotelAlternatives: hotelOptions.slice(1),
      nearby, splitStays,
      ticket,
      flight,
      combinedTotalCents,
      assumptions: [
        query.adults > query.rooms * INCLUDED_ADULTS_PER_ROOM
          ? "Hotel estimates use one room type for the entire stay. Universal's rates cover two adults per room, so this total adds its nightly charge for each extra adult. Children add nothing to the room rate."
          : "Hotel estimates use one room type for the entire stay, sized for your party and multiplied by the number of rooms. Children add nothing to the room rate.",
        "Mobility and hearing accessible rooms are left out of these suggestions. To price one, open the hotel and choose it from the room-type list.",
        ticketAssumption,
        query.origin && flight?.basis === "exact-date"
          ? "The airfare component uses a recently observed cached fare for the selected dates, multiplied by every traveler."
          : query.origin && flight?.basis === "nearby-date"
            ? "The airfare component uses the closest recently observed fare for the same route and trip length; its source date is shown beside the estimate."
            : query.origin && flight?.basis === "route-baseline"
              ? "The airfare component uses the median of recently observed fares for this route because Aviasales had no matching-date fare. It is a planning baseline, not a quote."
              : query.origin
                ? "No recently observed airfare baseline is available for this departure market yet."
          : "Flights are excluded because no departure city was selected.",
        "Hotel tax is included where supplied. Ticket sales tax, parking and separately purchased Express passes are extra. Confirm prices and availability before booking.",
      ],
    })
  );
});
