import assert from "node:assert/strict";
import { test } from "node:test";
import { TripQuoteQuery } from "@ratecoaster/shared";
import {
  buildPlannerFlightEstimate,
  completeTripTotal,
  recommendTicket,
  eligibleTicketRows,
  passCoversEpicOnDate,
  selectPlannerFare,
  summarizeHotelOptions,
  type HotelQuoteRow,
  type PlannerFareCandidate,
  type TicketQuoteRow,
} from "./trips.js";

const OBSERVED = new Date("2026-09-01T12:00:00Z");

function fare(
  departDate: string,
  tripLengthDays: number,
  priceCents: number
): PlannerFareCandidate {
  return {
    origin: "PDX",
    destination: "MCO",
    departDate,
    tripLengthDays,
    priceCents,
    currency: "USD",
    airline: "AA",
    transfers: 1,
    expiresAt: new Date("2026-09-01T13:00:00Z"),
    observedAt: OBSERVED,
  };
}

function night(stayDate: string, room: string, nightlyCents: number, maxOccupancy: number | null = 4): HotelQuoteRow {
  return {
    propertyId: "cabana",
    propertySlug: "cabana-bay",
    propertyName: "Cabana Bay",
    tier: "value",
    includesExpressPass: false,
    roomTypeId: room,
    roomTypeName: room,
    maxOccupancy,
    stayDate,
    nightlyCents,
    totalCents: Math.round(nightlyCents * 1.125),
  };
}

test("suggests a standard room over a cheaper accessible one", () => {
  const rows = [
    night("2027-02-08", "Standard Hearing Accessible 2 Queen Beds", 15_000),
    night("2027-02-08", "Standard 2 Queen Beds", 16_000),
  ];
  assert.equal(summarizeHotelOptions(rows, 1, 1)[0]?.roomTypeName, "Standard 2 Queen Beds");
});

test("prices extra adults with tax and skips rooms the party cannot fit", () => {
  const rows = [
    night("2027-02-08", "Standard 2 Queen Beds", 16_900, 4),
    night("2027-02-08", "Family Suite Interior Entry", 26_200, 6),
  ];
  // Universal quoted $209 before tax for four adults where two pay $169.
  const four = summarizeHotelOptions(rows, 1, 1, { adults: 4, children: 0 })[0]!;
  assert.equal(four.averageNightlyCents, 20_900);
  assert.equal(four.subtotalCents, Math.round(16_900 * 1.125) + 4_500);
  const family = summarizeHotelOptions(rows, 1, 1, { adults: 2, children: 3 })[0]!;
  assert.equal(family.roomTypeName, "Family Suite Interior Entry");
  assert.equal(family.averageNightlyCents, 26_200);
});

test("includes airfare when a flight was requested", () => {
  assert.equal(
    completeTripTotal({
      hotelCents: 80_000,
      ticketCents: 50_000,
      flightRequested: true,
      flightCents: 60_000,
    }),
    190_000
  );
});

test("does not present a partial total when requested airfare is missing", () => {
  assert.equal(
    completeTripTotal({
      hotelCents: 80_000,
      ticketCents: 50_000,
      flightRequested: true,
      flightCents: null,
    }),
    null
  );
});

test("keeps the driving total independent of airfare", () => {
  assert.equal(
    completeTripTotal({
      hotelCents: 80_000,
      ticketCents: 50_000,
      flightRequested: false,
      flightCents: null,
    }),
    130_000
  );
});

test("accepts a supported IATA origin and rejects arbitrary input", () => {
  const base = { checkIn: "2026-11-03", checkOut: "2026-11-08" };
  assert.equal(TripQuoteQuery.parse({ ...base, origin: "NYC" }).origin, "NYC");
  assert.equal(TripQuoteQuery.safeParse({ ...base, origin: "Chicago" }).success, false);
});

test("prefers an exact-date and exact-length fare", () => {
  const selected = selectPlannerFare(
    [fare("2026-10-01", 5, 20_000), fare("2026-10-03", 5, 15_000)],
    "2026-10-01",
    5
  );
  assert.equal(selected?.basis, "exact-date");
  assert.equal(selected?.row.priceCents, 20_000);
  assert.equal(selected?.dateDifferenceDays, 0);
});

test("uses the closest same-length fare and discloses the date distance", () => {
  const selected = selectPlannerFare(
    [fare("2026-10-08", 5, 18_000), fare("2026-09-29", 5, 22_000)],
    "2026-10-01",
    5
  );
  assert.equal(selected?.basis, "nearby-date");
  assert.equal(selected?.row.departDate, "2026-09-29");
  assert.equal(selected?.dateDifferenceDays, 2);
});

test("live flight search uses the requested dates when its estimate came from a nearby date", () => {
  const selected = selectPlannerFare(
    [fare("2026-09-27", 7, 36_000)],
    "2026-09-15",
    7
  );
  assert.ok(selected);

  const flight = buildPlannerFlightEstimate(
    selected,
    {
      checkIn: "2026-09-15",
      checkOut: "2026-09-22",
      passengers: 2,
      marker: "767870",
    },
    new Date("2026-09-01T12:30:00Z")
  );

  assert.equal(flight.departDate, "2026-09-15");
  assert.equal(flight.estimateDepartDate, "2026-09-27");
  assert.equal(
    flight.bookingUrl,
    "https://www.aviasales.com/search/PDX1509MCO22092?marker=767870"
  );
});

test("falls back to the median recent route fare when dates and lengths do not match", () => {
  const selected = selectPlannerFare(
    [
      fare("2026-09-02", 3, 12_000),
      fare("2026-12-20", 7, 30_000),
      fare("2027-01-05", 4, 20_000),
    ],
    "2026-11-01",
    10
  );
  assert.equal(selected?.basis, "route-baseline");
  assert.equal(selected?.row.priceCents, 20_000);
  assert.equal(selected?.dateDifferenceDays, null);
});

test("returns no airfare estimate when the route has no recent observations", () => {
  assert.equal(selectPlannerFare([], "2026-10-01", 5), null);
});

test("Epic-inclusive Annual Pass covers tickets from January 4, 2027 onward", () => {
  assert.equal(passCoversEpicOnDate("APH", true, "2027-01-04"), true);
  assert.equal(passCoversEpicOnDate("APH", true, "2027-01-03"), false);
  assert.equal(passCoversEpicOnDate("APH", false, "2027-02-10"), false);
  assert.equal(passCoversEpicOnDate("STANDARD", true, "2027-02-10"), false);

  const rows: TicketQuoteRow[] = [
    {
      productSlug: "uor-1-day-epic-universe",
      productName: "1-Day Universal Epic Universe",
      ticketDays: 1,
      parkCount: 1,
      guestCategory: "adult",
      priceCents: 16_000,
      totalCents: 16_000,
    },
  ];
  assert.deepEqual(eligibleTicketRows(rows, "APH", true, "2027-01-04"), []);
  assert.equal(eligibleTicketRows(rows, "APH", true, "2026-12-20").length, 1);

  assert.equal(
    completeTripTotal({
      hotelCents: 80_000,
      ticketCents: null,
      ticketRequired: false,
      flightRequested: false,
      flightCents: null,
    }),
    80_000
  );

  const base = { checkIn: "2027-01-10", checkOut: "2027-01-14", rateCode: "APH" };
  assert.equal(TripQuoteQuery.parse({ ...base, passIncludesEpic: "false" }).passIncludesEpic, false);
  assert.equal(TripQuoteQuery.parse({ ...base, passIncludesEpic: "true" }).passIncludesEpic, true);
});

test("a missing child price cannot silently reduce a family quote", () => {
  const row: TicketQuoteRow = {productSlug:"three",productName:"Three",ticketDays:3,parkCount:2,
    guestCategory:"adult",priceCents:100,totalCents:300};
  const two = {...row,productSlug:"two",ticketDays:2,totalCents:200};
  const best = recommendTicket([row,two,{...two,guestCategory:"child"}],3,2,1,"2027-02-01");
  assert.equal(best?.subtotalCents,600);
  assert.equal(best?.exactDurationMatch,false);
  assert.equal(best?.uncoveredTripDays,1);
});

test("trip windows reject impossible days and excessive flexibility", () => {
  const dates = {checkIn:"2027-01-01",checkOut:"2027-01-03"};
  assert.equal(TripQuoteQuery.safeParse({...dates,flex:"15"}).success,false);
  assert.equal(TripQuoteQuery.safeParse({...dates,checkOut:"2027-02-29"}).success,false);
  assert.equal(TripQuoteQuery.safeParse({...dates,flex:"14",firstParkOffset:"1",parkDays:"2"}).success,true);
});
