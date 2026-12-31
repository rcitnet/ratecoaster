import {
  centsToDisplay,
  closureDateLabel,
  closuresBetween,
  ORIGINS,
  TripQuoteQuery,
  type TripQuote,
} from "@ratecoaster/shared";
import { TripActions, ExpressComparison } from "@/components/TripTools";
import { tripLink, hotelLink } from "@/lib/planning";
import { AdSlot } from "@/components/AdSlot";
import { AffiliateDisclosure } from "@/components/AffiliateDisclosure";
import { TripDateFields } from "@/components/TripDateFields";
import { HotelPhoto } from "@/components/HotelPhoto";
import { formatLongDate, getClient, relativeTime, TIER_LABELS } from "@/lib/api";
import { addIsoDays } from "@/lib/trip-form";

import { pageMetadata } from "@/lib/seo";
import { PageExplainer } from "@/components/PageExplainer";

export const metadata = pageMetadata({
  title: "Price your Universal trip",
  description:
    "Pick your dates and party, then estimate airfare, hotel and ticket costs for one Universal Orlando trip.",
  path: "/plan",
});

export const revalidate = 0;

function todayInOrlando(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "01";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function numberParam(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.trunc(parsed) : fallback;
}

function durationCopy(ticket: NonNullable<TripQuote["ticket"]>, rateCode: TripQuote["rateCode"], passIncludesEpic: boolean): string {
  if (rateCode === "APH" && passIncludesEpic) {
    return "Epic Universe Annual Pass visits begin January 4, 2027, so this pre-launch quote includes one separate Epic Universe day";
  }
  if (rateCode === "APH") {
    return "One Epic Universe admission day; USF and Islands of Adventure are assumed to be covered by your 2-Park or Volcano Bay pass";
  }
  if (ticket.exactDurationMatch) return "Covers your requested park days";
  return `${ticket.ticketDays}-day ticket is the closest tracked fit; ${ticket.uncoveredTripDays} park day${ticket.uncoveredTripDays === 1 ? " is" : "s are"} not covered`;
}

type PassMode = "standard" | "aph-2p" | "aph-epic";

function resolvePassSelection(params: {
  passMode?: string;
  rateCode?: string;
  passIncludesEpic?: string;
}): { passMode: PassMode; rateCode: "STANDARD" | "APH"; passIncludesEpic: boolean } {
  if (params.passMode === "aph-epic") {
    return { passMode: "aph-epic", rateCode: "APH", passIncludesEpic: true };
  }
  if (params.passMode === "aph-2p") {
    return { passMode: "aph-2p", rateCode: "APH", passIncludesEpic: false };
  }
  if (params.passMode === "standard") {
    return { passMode: "standard", rateCode: "STANDARD", passIncludesEpic: false };
  }
  const isAph = params.rateCode === "APH";
  const hasEpic = isAph && ["1", "true", "yes", "on"].includes((params.passIncludesEpic ?? "").toLowerCase());
  return {
    passMode: !isAph ? "standard" : hasEpic ? "aph-epic" : "aph-2p",
    rateCode: isAph ? "APH" : "STANDARD",
    passIncludesEpic: hasEpic,
  };
}

function flightBadge(basis: NonNullable<TripQuote["flight"]>["basis"]): string {
  if (basis === "exact-date") return "Exact-date cached airfare";
  if (basis === "nearby-date") return "Nearby-date airfare estimate";
  return "Recent route airfare baseline";
}

export default async function TripPlannerPage({
  searchParams,
}: {
  searchParams: Promise<{
    checkIn?: string;
    checkOut?: string;
    origin?: string;
    rooms?: string;
    adults?: string;
    children?: string;
    rateCode?: string;
    passIncludesEpic?: string;
    passMode?: string;
    flex?: string;
    parkDays?: string;
    firstParkOffset?: string;
    itinerary?: string;
  }>;
}) {
  const params = await searchParams;
  const today = todayInOrlando();
  const passSelection = resolvePassSelection(params);
  const defaults = {
    checkIn: addIsoDays(today, 14),
    checkOut: addIsoDays(today, 17),
    origin: "",
    rooms: 1,
    adults: 2,
    children: 0,
  };
  const values = {
    checkIn: params.checkIn ?? defaults.checkIn,
    checkOut: params.checkOut ?? defaults.checkOut,
    origin: params.origin ?? defaults.origin,
    rooms: numberParam(params.rooms, defaults.rooms),
    adults: numberParam(params.adults, defaults.adults),
    children: numberParam(params.children, defaults.children),
    rateCode: passSelection.rateCode,
    passIncludesEpic: passSelection.passIncludesEpic,
    passMode: passSelection.passMode,
  };
  const offset = numberParam(params.firstParkOffset, 0);
  const nights = (Date.parse(values.checkOut) - Date.parse(values.checkIn)) / 86_400_000;
  const settings = {
    flex: numberParam(params.flex, 3),
    parkDays: params.parkDays ? numberParam(params.parkDays, 0) : Math.min(nights, nights + 1 - offset),
    firstParkOffset: offset,
  };
  const submitted = Boolean(params.checkIn || params.checkOut);
  const parsed = TripQuoteQuery.safeParse({
    ...settings,
    checkIn: values.checkIn,
    checkOut: values.checkOut,
    origin: values.origin || undefined,
    rooms: values.rooms,
    adults: values.adults,
    children: values.children,
    rateCode: values.rateCode,
    passIncludesEpic: values.passIncludesEpic,
  });
  let quote: TripQuote | null = null;
  let error: string | null = parsed.success ? null : "Check the dates and party details, then try again.";

  const client = await getClient();
  if (submitted && parsed.success) {
    try {
      quote = await client.tripQuote(parsed.data);
    } catch (err) {
      error = err instanceof Error ? err.message : "We could not build this trip estimate yet.";
    }
  }

  const [express, outlook] = quote?.hotel ? await Promise.all([
    client.expressPassCalendar({from:quote.checkIn, to:quote.checkOut, days:1, passType:"unlimited"}).catch(() => []),
    client.crowdCalendar({parkSlug:"universal-studios-florida",from:quote.checkIn,to:quote.checkOut}).catch(() => null),
  ]) : [[],null] as const;
  const prices = Object.fromEntries(express.filter((r) => r.available && r.parkSlugs.length === 2 &&
    r.parkSlugs.includes("universal-studios-florida") && r.parkSlugs.includes("islands-of-adventure"))
    .map((r) => [r.validDate, r.totalCents]));
  const crowd = Object.fromEntries((outlook?.days ?? []).map((d) => [d.date,d.level]));
  const closures = quote ? closuresBetween(quote.checkIn, quote.checkOut) : [];

  return (
    <main className="section page-refresh planner-refresh">
      <div className="trip-hero">
        <div>
          <p className="refresh-eyebrow">Make it your kind of trip</p>
          <h1>The excitement starts with a plan.</h1>
          <p className="lede">
            Choose your dates, party and park days. We&apos;ll find the least-expensive complete hotel stay
            and match it with the ticket duration and cached round-trip airfare that best fit your visit.
          </p>
          <div className="planner-steps" aria-label="Your planning steps"><span><b>01</b> Pick your dates</span><span><b>02</b> Bring your party</span><span><b>03</b> See the whole trip</span></div>
        </div>

        <form action="/plan#results" method="get" className="trip-form">
          <div className="trip-form-heading"><p className="refresh-eyebrow">Start here</p><h2>Your trip details</h2></div>
          <TripDateFields
            initialCheckIn={values.checkIn}
            initialCheckOut={values.checkOut}
            today={today}
          />
          <label>
            <span>Flying from</span>
            <select className="field" name="origin" defaultValue={values.origin}>
              <option value="">We&apos;re driving — no flights</option>
              {ORIGINS.map((origin) => (
                <option key={origin.code} value={origin.code}>{origin.label}</option>
              ))}
            </select>
          </label>
          <label>
            <span>Rooms</span>
            <input className="field" type="number" name="rooms" min="1" max="4" defaultValue={values.rooms} required />
          </label>
          <label>
            <span>Adults</span>
            <input className="field" type="number" name="adults" min="1" max="8" defaultValue={values.adults} required />
          </label>
          <label>
            <span>Children</span>
            <input className="field" type="number" name="children" min="0" max="8" defaultValue={values.children} required />
          </label>
          <label>
            <span>Hotel rate &amp; pass access</span>
            <select className="field" name="passMode" defaultValue={values.passMode}>
              <option value="standard">Standard rate (public tickets)</option>
              <option value="aph-2p">Pass Member — 2-Park / VB pass (+1-day Epic)</option>
              <option value="aph-epic">Pass Member — 3-Park / 4-Park w/ Epic ($0 from Jan 4)</option>
            </select>
          </label>
          <label>Flexible arrival
            <select name="flex" className="field" defaultValue={settings.flex}>
              {[0,1,3,7,14].map((d) => <option key={d} value={d}>{d ? "±" + d + " days" : "Exact dates"}</option>)}
            </select>
          </label>
          <label>First park day
            <select name="firstParkOffset" className="field" defaultValue={settings.firstParkOffset}>
              {Array.from({length:31}, (_,i) => <option key={i} value={i}>{i ? "Day " + (i+1) : "Check-in day"}</option>)}
            </select>
          </label>
          <label>Park days · defaults to one per night
            <input className="field" name="parkDays" type="number" min="1" max="31" placeholder="One per night" defaultValue={params.parkDays}/>
          </label>
          <button type="submit" className="btn btn-primary btn-lg">Find my best trip price</button>
          <p className="tiny muted">The complete collected year is free to explore. Save a plan on this device or sign in for price alerts.</p>
        </form>
      </div>

      {error ? <div className="notice notice-warn"><b>We need one change:</b> {error}</div> : null}

      {quote ? (
        <section id="results" className="trip-results" aria-live="polite">
          <div className="trip-total-card">
            <div>
              <span className="badge badge-deal">{quote.combinedTotalCents === null ? "Partial estimate" : "Trip estimate"}</span>
              <h2>{formatLongDate(quote.checkIn)} to {formatLongDate(quote.checkOut)}</h2>
              <p className="muted">
                {quote.nights} nights · {settings.parkDays} park day{settings.parkDays === 1 ? "" : "s"} from {addIsoDays(quote.checkIn,offset)} · {quote.adults} adult{quote.adults === 1 ? "" : "s"}
                {quote.children ? ` · ${quote.children} child${quote.children === 1 ? "" : "ren"}` : ""}
              </p>
            </div>
            <div className="trip-grand-total">
              <span>
                {quote.ticketCoveredByPass
                  ? quote.origin
                    ? "Flights + hotel (pass covers parks)"
                    : "Hotel only (pass covers parks)"
                  : quote.origin
                    ? "Flights + hotel + tickets"
                    : "Hotel + tickets"}
              </span>
              <strong>{centsToDisplay(quote.combinedTotalCents)}</strong>
              <small>{quote.combinedTotalCents === null ? "complete total unavailable" : "estimated trip total"}</small>
            </div>
          </div>

          {settings.flex > 0 && <section className="rc-panel">
            <p className="refresh-eyebrow">Flexible arrival · ±{settings.flex} days</p>
            <h2>Lowest complete estimates</h2>
            <p>Up to five options with the same length and party. Only dates with all requested prices appear. Airfares can be estimates.</p>
            {quote.nearby?.length ? quote.nearby.slice(0, 5).map((row) =>
              <a key={row.checkIn} className="rc-line" href={tripLink(quote!,settings,row.checkIn)+"#results"}>
                <div><b>{row.checkIn} → {row.checkOut}</b>{row.checkIn === quote!.checkIn && " · Selected"}
                  <small>{row.hotel} · {row.ticket ?? "Pass admission"} {row.airfare && " · " + row.airfare + " airfare"}</small></div>
                <strong>{centsToDisplay(row.total)}</strong>
                {quote!.combinedTotalCents !== null && row.total < quote!.combinedTotalCents &&
                  <span className="badge badge-deal">Save {centsToDisplay(quote!.combinedTotalCents-row.total)}</span>}
              </a>) : <p>No complete matches. Try fewer park days or a different rate type.</p>}
          </section>}
          <TripActions link={tripLink(quote,settings)} nights={quote.nights} initial={/^[0-5]{1,31}$/.test(params.itinerary ?? "") ? params.itinerary! : ""} />
          <div className={`grid ${quote.origin ? "grid-3" : "grid-2"} trip-breakdown`}>
            <article className="card">
              {quote.hotel ? <HotelPhoto slug={quote.hotel.propertySlug} name={quote.hotel.propertyName} /> : null}
              <span className="badge badge-blue">Best hotel stay</span>
              {quote.hotel ? (
                <>
                  <h3>{quote.hotel.propertyName}</h3>
                  <p className="muted">
                    {TIER_LABELS[quote.hotel.tier] ?? quote.hotel.tier} · {quote.hotel.roomTypeName ?? "Room type pending"}
                  </p>
                  <div className="trip-price-line">
                    <strong>{centsToDisplay(quote.hotel.averageNightlyCents)}</strong><span>average / room / night, before tax</span>
                  </div>
                  <p>{centsToDisplay(quote.hotel.subtotalCents)} hotel subtotal for {quote.rooms} room{quote.rooms === 1 ? "" : "s"} · {quote.hotel.taxIncluded ? "tax included" : "tax may be extra"}</p>
                  {quote.hotel.oldestCheck && <small>Oldest nightly check {relativeTime(quote.hotel.oldestCheck)}</small>}
                  {quote.hotel.includesExpressPass ? <span className="badge badge-express">Express Unlimited included</span> : null}
                  <div><a className="btn btn-ghost btn-sm" href={hotelLink(quote,quote.hotel)}>See hotel rates</a></div>
                </>
              ) : <p>We have no matching room recorded for every night. Try other dates or a different rate type.</p>}
            </article>

            <article className="card">
              <span className="badge badge-purple">
                {quote.ticketCoveredByPass
                  ? "Pass Member admission"
                  : quote.rateCode === "APH"
                    ? "Epic Universe add-on"
                    : "Recommended tickets"}
              </span>
              {quote.ticketCoveredByPass ? (
                <>
                  <h3>Covered by your Annual Pass</h3>
                  <p className="muted">
                    Assumes everyone has eligible 3-Park or 4-Park passes for USF, Islands of Adventure, and
                    Epic Universe (visits from Jan 4, 2027). Advance Epic reservations are required
                    (up to 2 active at a time). <a href="/crowd-calendar?park=epic-universe#hours">Check blockouts before booking.</a>
                  </p>
                  <div className="trip-price-line">
                    <strong>$0</strong><span>added ticket cost</span>
                  </div>
                  <div><a className="btn btn-ghost btn-sm" href="/annual-passes">Compare pass tiers &amp; rules</a></div>
                </>
              ) : quote.ticket ? (
                <>
                  <h3>{quote.ticket.productName}</h3>
                  <p className="muted">{durationCopy(quote.ticket, quote.rateCode, quote.passIncludesEpic)}</p>
                  <div className="trip-price-line">
                    <strong>{centsToDisplay(quote.ticket.subtotalCents)}</strong><span>party ticket subtotal</span>
                  </div>
                  <p className="tiny muted">
                    Adults {centsToDisplay(quote.ticket.adultUnitCents)} each
                    {quote.children ? ` · Children ${centsToDisplay(quote.ticket.childUnitCents)} each` : ""}
                  </p>
                  <div><a className="btn btn-ghost btn-sm" href={`/tickets?destination=universal-orlando&product=${quote.ticket.productSlug}&date=${quote.ticket.startDate}`}>See ticket calendar</a></div>
                </>
              ) : <p>No ticket price is available for the selected first park day and party.</p>}
            </article>

            {quote.origin ? (
              <article className="card">
                <span className="badge badge-blue">
                  {quote.flight ? flightBadge(quote.flight.basis) : "Cached round-trip airfare"}
                </span>
                {quote.flight ? (
                  <>
                    <h3>{quote.flight.origin} to {quote.flight.destination}</h3>
                    {quote.flight.basis !== "route-baseline" ? (
                      <p className="muted">
                        {quote.flight.airline ? `${quote.flight.airline} · ` : ""}
                        {quote.flight.transfers === 0
                          ? "Non-stop"
                          : quote.flight.transfers === null
                            ? "Stops not reported"
                            : `${quote.flight.transfers} stop${quote.flight.transfers === 1 ? "" : "s"}`}
                      </p>
                    ) : (
                      <p className="muted">
                        Median of recently observed fares for this route; not specific to your dates or trip length.
                      </p>
                    )}
                    <div className="trip-price-line">
                      <strong>{centsToDisplay(quote.flight.subtotalCents, quote.flight.currency)}</strong>
                      <span>party airfare estimate</span>
                    </div>
                    <p className="tiny muted">
                      From {centsToDisplay(quote.flight.perPassengerCents, quote.flight.currency)} per traveler
                      {quote.flight.basis === "nearby-date" && quote.flight.estimateDepartDate
                        ? ` · based on ${formatLongDate(quote.flight.estimateDepartDate)} (${quote.flight.dateDifferenceDays} day${quote.flight.dateDifferenceDays === 1 ? "" : "s"} away)`
                        : ""}
                      {quote.flight.basis === "exact-date" ? " · exact travel date" : ""}
                      {` · observed ${relativeTime(quote.flight.observedAt)}`}
                    </p>
                    {quote.flight.upstreamExpired ? (
                      <p className="tiny muted">
                        Aviasales&apos; short-lived source cache has expired. Use this as a planning estimate and check the live result before booking.
                      </p>
                    ) : null}
                    {quote.flight.bookingUrl ? (
                      <div>
                        <a
                          className="btn btn-ghost btn-sm"
                          href={quote.flight.bookingUrl}
                          target="_blank"
                          rel="sponsored noopener noreferrer"
                        >
                          Check live flights
                        </a>
                        <AffiliateDisclosure merchant="aviasales" />
                      </div>
                    ) : null}
                  </>
                ) : (
                  <p>
                    No recently observed fare or route baseline is available for this departure market yet.
                    The hotel and ticket amounts remain visible, but they are not presented as a complete total.
                  </p>
                )}
              </article>
            ) : null}
          </div>

          {quote.hotel && <ExpressComparison trip={quote} prices={prices} crowd={crowd}
            start={addIsoDays(quote.checkIn,settings.firstParkOffset)}
            count={settings.parkDays ?? quote.tripDays - settings.firstParkOffset} />}
          {quote.hotelAlternatives.length ? (
            <>
              <h2 className="trip-alternatives-title">Other complete hotel options</h2>
              <div className="grid grid-3">
                {quote.hotelAlternatives.map((option) => (
                  <a key={option.propertySlug} href={hotelLink(quote!,option)} className="card card-hover">
                    <HotelPhoto slug={option.propertySlug} name={option.propertyName} />
                    <span className="badge">{TIER_LABELS[option.tier] ?? option.tier}</span>
                    <h3>{option.propertyName}</h3>
                    <p className="muted tiny">{option.roomTypeName ?? "Room type pending"}</p>
                    <div className="trip-price-line"><strong>{centsToDisplay(option.subtotalCents)}</strong><span>stay subtotal · {option.taxIncluded ? "tax included" : "tax may be extra"}</span></div>
                  </a>
                ))}
              </div>
            </>
          ) : null}

          {closures.length ? (
            <div className="notice notice-warn">
              <b>Closed during your dates</b>
              <ul>
                {closures.map((closure) => (
                  <li key={`${closure.parkSlug}-${closure.attraction ?? "park"}`}>
                    {closure.attraction ? `${closure.attraction} (${closure.parkName})` : `All of ${closure.parkName}`}: {closureDateLabel(closure)}
                  </li>
                ))}
              </ul>
              <a href="/closures"><b>See every announced closure</b></a>
            </div>
          ) : null}

          <div className="notice trip-assumptions">
            <b>How this estimate works</b>
            <ul>{quote.assumptions.map((assumption) => <li key={assumption}>{assumption}</li>)}</ul>
          </div>

          <AdSlot
            placement="planner-after-results"
            slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_PLANNER}
          />
        </section>
      ) : null}

      <PageExplainer page="plan" />
    </main>
  );
}
