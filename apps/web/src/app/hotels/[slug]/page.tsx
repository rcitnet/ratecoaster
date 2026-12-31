import { median, realDate } from "@/lib/planning";
import { parkLocalDate } from "@ratecoaster/shared";
import { Parking } from "@/components/Parking";
import {
  centsToDisplay,
  RateCode,
  RATE_CODE_LABELS,
  type RateCode as RateCodeValue,
} from "@ratecoaster/shared";
import {
  getPublicClient, EMPTY_GATE, formatLongDate, formatStayDate, relativeTime, safe, propertyTierLabel,
} from "@/lib/api";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdSlot } from "@/components/AdSlot";
import { breadcrumbSchema, jsonLd, pageMetadata, SITE_URL } from "@/lib/seo";
import { WatchButton } from "@/components/WatchButton";
import { PageIntro } from "@/components/PageIntro";
import hotelImages from "@/lib/hotel-images.json";
import { HotelProfileSection, HotelSummary } from "@/components/HotelProfileSection";

export const revalidate = 60;

/**
 * Per-hotel metadata — the highest-value SEO surface on the site.
 *
 * "cabana bay passholder rate" and its cousins are exactly the long-tail
 * queries this site should own, and they can only be won with a page whose
 * title and description name that specific hotel. A shared title makes eleven
 * hotels compete as one page and win nothing.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const client = getPublicClient(60);
  const properties = await safe(client.listProperties(), []);
  const property = properties.find((p) => p.slug === slug);

  if (!property) {
    return pageMetadata({
      title: "Hotel not found",
      description: "We don't track a hotel with that name yet.",
      path: `/hotels/${slug}`,
      noindex: true,
    });
  }

  const express = property.includesExpressPass
    ? " Includes free Express Unlimited."
    : "";
  const isOrlando = property.destination === "universal-orlando";

  return pageMetadata({
    title: isOrlando
      ? `${property.name} Rates — Passholder (UOAP) & Standard (2027)`
      : `${property.name} Rates & Price History (2027)`,
    description: isOrlando
      ? `Live 2027 ${property.name} nightly rates for 365 nights at Annual Passholder (UOAP/APH) and standard prices, with price history.${express}`
      : `Live 2027 ${property.name} nightly rates for 365 nights with step-chart price history.${express}`,
    path: `/hotels/${slug}`,
  });
}

/**
 * Inline SVG step chart rather than a charting library.
 *
 * Because observations are only written when a price actually changes, this
 * series already IS a step function — no smoothing, no downsampling, and no
 * 90KB dependency to draw a dozen points.
 */
function PriceHistory({ points }: { points: Array<{ observedAt: string; nightlyCents: number }> }) {
  if (points.length < 2) return null;
  const w = 720, h = 200, pad = 26;
  const values = points.map((p) => p.nightlyCents);
  const min = Math.min(...values), max = Math.max(...values);
  const span = max - min || 1;
  const start = Date.parse(points[0]!.observedAt);
  const duration = Date.parse(points.at(-1)!.observedAt) - start || 1;
  const x = (i: number) => pad + ((Date.parse(points[i]!.observedAt) - start) / duration) * (w - pad * 2);
  const y = (v: number) => h - pad - ((v - min) / span) * (h - pad * 2);

  let d = `M ${x(0)} ${y(values[0]!)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${x(i)} ${y(values[i - 1]!)} L ${x(i)} ${y(values[i]!)}`;
  }
  const area = `${d} L ${x(points.length - 1)} ${h - pad} L ${x(0)} ${h - pad} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} role="img" aria-label="Price history">
      <path d={area} fill="#e8ecff" />
      <path d={d} fill="none" stroke="#3355ee" strokeWidth="3" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={p.observedAt} cx={x(i)} cy={y(p.nightlyCents)} r="4" fill="#3355ee"><title>{p.observedAt.slice(0, 10) + " · " + centsToDisplay(p.nightlyCents)}</title></circle>
      ))}
      <text x={pad} y={16} fontSize="12" fill="#7d76a3">{centsToDisplay(max)}</text>
      <text x={pad} y={h - 6} fontSize="12" fill="#7d76a3">{centsToDisplay(min)}</text>
    </svg>
  );
}

export default async function PropertyPage({
  params, searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ stayDate?: string; rateCode?: string; roomTypeId?: string; adults?: string; children?: string; rooms?: string; checkOut?: string; range?: string }>;
}) {
  const { slug } = await params;
  const search = await searchParams;
  const client = getPublicClient(60);
  const [properties, filterOptions] = await Promise.all([
    safe(client.listProperties(), []),
    safe(client.rateFilterOptions({ propertySlug: slug }), { rateCodes: [], roomTypes: [] }),
  ]);

  const property = properties.find((p) => p.slug === slug);
  if (!property) {
    // Return a real HTTP 404 rather than an HTTP 200 "Hotel not found" page
    // (which Google Search Console flags as a Soft 404).
    notFound();
  }

  const availableRateCodes: RateCodeValue[] = property.destination === "universal-orlando"
    ? [...new Set<RateCodeValue>(["STANDARD","APH",...filterOptions.rateCodes])]
    : filterOptions.rateCodes.length ? filterOptions.rateCodes : ["STANDARD"];
  const requestedRateCode = search.rateCode
    ? RateCode.catch("STANDARD").parse(search.rateCode)
    : null;
  // Rate plans are listed for this hotel only when it has upcoming nights on
  // them, so an unrequested default always has something to show.
  const rateCode = requestedRateCode && availableRateCodes.includes(requestedRateCode)
    ? requestedRateCode
    : filterOptions.rateCodes.includes("APH")
      ? "APH"
      : availableRateCodes[0]!;
  const rateChoices = availableRateCodes.map((code) => ({
    code,
    label: RATE_CODE_LABELS[code],
  }));
  const roomTypeId = filterOptions.roomTypes.some((room) => room.id === search.roomTypeId)
    ? search.roomTypeId
    : undefined;
  const selectedRoomType = filterOptions.roomTypes.find((room) => room.id === roomTypeId);
  const rates = await safe(
    client.listRates({ propertySlug: slug, rateCode, roomTypeId, limit: 500 }),
    {
      items: [], attribution: [], gate: EMPTY_GATE,
    } as Awaited<ReturnType<typeof client.listRates>> & { gate: typeof EMPTY_GATE }
  );
  const selectedDate = realDate(search.stayDate) ? search.stayDate : rates.items[0]?.stayDate;
  const rate = rates.items.find((r) => r.stayDate === selectedDate);
  const range = [30,90,365].includes(Number(search.range)) ? Number(search.range) : 90;
  const exactRoom = roomTypeId ?? rate?.roomTypeId ?? undefined;
  const context = new URLSearchParams();
  for (const key of ["adults","children","rooms","checkOut"] as const) {
    if (search[key]) context.set(key,search[key]);
  }
  const contextQuery = context.size ? "&" + context : "";
  const hotelUrl = "/hotels/" + slug + "?rateCode=" + rateCode + (selectedDate ? "&stayDate=" + selectedDate : "") +
    (roomTypeId ? "&roomTypeId=" + roomTypeId : "") + contextQuery;

  const history = selectedDate && exactRoom
    ? await safe(client.rateHistory(slug, selectedDate, rateCode, exactRoom), [])
    : [];

  const recent = history.filter((point) => point.available && Date.parse(point.observedAt) >= Date.now() - range*86400000);
  const comparable = rate && exactRoom ? rates.items.filter((r) => r.roomTypeId === exactRoom &&
    r.stayDate !== selectedDate && Math.abs(Date.parse(r.stayDate)-Date.parse(rate.stayDate)) <= 56*86400000 &&
    new Date(r.stayDate).getUTCDay() === new Date(rate.stayDate).getUTCDay()) : [];
  const typical = median(comparable.map((r) => r.nightlyCents));
  const delta = rate && typical ? Math.round((rate.nightlyCents/typical-1)*100) : null;
  const confidence = comparable.length >= 8 && recent.length >= 5 ? "Higher" : comparable.length >= 4 ? "Moderate" : "Low";
  const cheapest = [...rates.items].sort((a, b) => a.nightlyCents - b.nightlyCents)[0];
  const roomTypeParam = roomTypeId ? `&roomTypeId=${encodeURIComponent(roomTypeId)}` : "";

  /*
   * Hotel schema, with an offer only when a real price exists.
   *
   * Deliberately no `priceRange` or `offers` on an empty page. Structured data
   * asserting a price we do not have is worse than none: Google penalises
   * markup that contradicts the visible page, and a family seeing a fabricated
   * rate in a search result is exactly the harm this site exists to prevent.
   */
  const hotelSchema: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Hotel",
    name: property.name,
    url: `${SITE_URL}/hotels/${slug}`,
    ...(property.latitude && property.longitude
      ? {
          geo: {
            "@type": "GeoCoordinates",
            latitude: property.latitude,
            longitude: property.longitude,
          },
        }
      : {}),
    ...(property.roomCount ? { numberOfRooms: property.roomCount } : {}),
    ...(cheapest
      ? {
          makesOffer: {
            "@type": "Offer",
            priceCurrency: "USD",
            price: (cheapest.nightlyCents / 100).toFixed(2),
            availability: "https://schema.org/InStock",
          },
        }
      : {}),
  };

  return (
    <main className="section page-refresh hotel-detail-refresh">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(hotelSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(
            breadcrumbSchema([
              { name: "Home", path: "/" },
              { name: "Hotels", path: "/hotels" },
              { name: property.name, path: `/hotels/${slug}` },
            ])
          ),
        }}
      />
      <a href="/hotels" className="tiny muted">← All hotels</a>
      <PageIntro eyebrow={`${propertyTierLabel(property.tier, property.onSite)} · Your next great stay`} title={property.name}
        image={Object.hasOwn(hotelImages, slug) ? { src: `/hotels/${slug}.webp`, alt: property.name, label: `Hotel photography · ${property.operator}` } : undefined}
        action={{ href: "#upcoming-nights", label: "Explore upcoming nights" }}>
        <p className="lede">Find dates worth booking, compare room types, and follow the price of your next stay.</p>
      </PageIntro>

      <HotelSummary slug={slug} />
      <Parking slug={slug} />

      <WatchButton
        propertyId={property.id}
        propertyName={property.name}
        destination={property.destination}
        rateCode={rateCode}
        returnTo={hotelUrl}
        initial={{...search, roomTypeId, roomTypes: filterOptions.roomTypes, checkIn:realDate(search.stayDate) ? search.stayDate : undefined,
          defaultNight:selectedDate,
          today:parkLocalDate(property.destination === "universal-kids-frisco" ? "America/Chicago" : "America/New_York")}}
      />

      {rateChoices.length > 1 ? (
        <div className="chips" style={{ margin: "16px 0 4px" }} aria-label="Rate type">
          {rateChoices.map((choice) => (
          <a
            key={choice.code}
            rel="nofollow"
            href={`/hotels/${slug}?rateCode=${choice.code}${selectedDate ? `&stayDate=${selectedDate}` : ""}${roomTypeParam}${contextQuery}#history`}
            className={`chip ${rateCode === choice.code ? "on" : ""}`}
            aria-pressed={rateCode === choice.code}
          >
            {choice.label}
          </a>
          ))}
        </div>
      ) : null}

      {filterOptions.roomTypes.length > 1 ? (
        <form
          action={`/hotels/${slug}`}
          method="get"
          style={{ display: "flex", gap: 10, alignItems: "end", flexWrap: "wrap", margin: "14px 0 20px" }}
        >
          {[...context].map(([key,value]) => <input key={key} type="hidden" name={key} value={value}/>)}
          <input type="hidden" name="rateCode" value={rateCode} />
          {selectedDate ? <input type="hidden" name="stayDate" value={selectedDate} /> : null}
          <label className="hotel-room-filter">
            <span className="tiny muted" style={{ display: "block", marginBottom: 5, fontWeight: 700 }}>
              ROOM TYPE
            </span>
            <select className="field" name="roomTypeId" defaultValue={roomTypeId ?? ""}>
              <option value="">Cheapest available room</option>
              {filterOptions.roomTypes.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}{room.maxOccupancy ? ` · sleeps ${room.maxOccupancy}` : ""}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-blue btn-sm">Apply</button>
        </form>
      ) : null}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0 20px" }}>
        <span className="badge badge-blue">{propertyTierLabel(property.tier, property.onSite)}</span>
        {property.includesExpressPass ? (
          <span className="badge badge-express">Free Express Unlimited</span>
        ) : null}
        {property.earlyParkAdmission ? <span className="badge badge-deal">Early park entry</span> : null}
        {property.roomCount ? (
          <span className="badge">{property.roomCount.toLocaleString()} rooms</span>
        ) : null}
      </div>

      {cheapest ? (
        <div className="card" style={{ background: "var(--cream)", borderColor: "transparent", marginBottom: 26 }}>
          <div className="tiny muted" style={{ fontWeight: 700 }}>CHEAPEST NIGHT YOU CAN SEE</div>
          <div style={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: 12, marginTop: 4 }}>
            <span className="deal-price">{centsToDisplay(cheapest.nightlyCents)}</span>
            <span className="muted">on {formatLongDate(cheapest.stayDate)}</span>
          </div>
          <div className="tiny muted" style={{ marginTop: 4 }}>
            {selectedRoomType?.name ?? cheapest.roomTypeName ?? "Cheapest available room"}
          </div>
        </div>
      ) : null}

      <section className="rc-panel" id="history">
        <div className="rc-row"><h3>Price history · {selectedDate}</h3>
          {[30,90,365].map((n) => <a rel="nofollow" className={"chip" + (n === range ? " on" : "")} key={n} href={hotelUrl + "&range=" + n + "#history"}>{n} days</a>)}
        </div>
        {rate ? <>
          <p><strong>{centsToDisplay(rate.nightlyCents)}</strong> · {rate.roomTypeName} · two adults before tax · checked {relativeTime(rate.observedAt)}</p>
          <div className="rc-fields">
            <div>Recorded low for this night<b>{centsToDisplay(rate.historicalLowCents)}</b></div>
            <div>Last change<b>{rate.changeCents === null ? "—" : (rate.changeCents > 0 ? "+" : "") + centsToDisplay(rate.changeCents)}</b></div>
            <div>Comparable median<b>{centsToDisplay(typical)} {delta !== null && " · " + Math.abs(delta) + "% " + (delta < 0 ? "below" : delta > 0 ? "above" : "difference")}</b></div>
          </div>
          <p><b>{confidence} confidence</b> · {confidence === "Low" ? "Watch for more prices." : delta !== null && delta <= -10 ? "Consider booking a refundable rate." : "Set a watch for a lower rate."}</p>
          <small>{comparable.length} other tracked nights for this room, rate and weekday within eight weeks. This compares current prices and cannot predict future changes.</small>
        </> : <p>No rate recorded for this selection.</p>}
        {recent.length >= 2 ? <><PriceHistory points={recent} /><small>{recent.length} available observations from {recent[0]!.observedAt.slice(0,10)} through {recent.at(-1)!.observedAt.slice(0,10)}. Only changes are recorded.</small></> :
          <p className="tiny muted">Fewer than two available readings for this room and night in the last {range} days.</p>}
      </section>

      <AdSlot
        placement="hotel-before-calendar"
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOTEL_DETAIL}
      />

      <h2 id="upcoming-nights" style={{ marginTop: 34 }}>Upcoming nights</h2>
      {selectedRoomType ? <p className="tiny muted">Showing {selectedRoomType.name}.</p> : null}
      <div
        className="table-wrap pricing-scroll"
        style={{ marginTop: 14 }}
        tabIndex={0}
        role="region"
        aria-label="Upcoming hotel nights; scroll horizontally and vertically to see all rates"
      >
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Room type</th>
              <th className="num">{rateCode === "APH" ? "Passholder" : "Standard"}</th>
              {rateCode === "APH" ? <th className="num">Standard</th> : null}
              {rateCode === "APH" ? <th className="num">You save</th> : null}
              <th className="num">Lowest seen</th>
              <th className="num">Checked</th>
            </tr>
          </thead>
          <tbody>
            {rates.items.map((rate) => (
              <tr key={rate.stayDate}>
                <td>
                  <a rel="nofollow" href={`/hotels/${slug}?stayDate=${rate.stayDate}&rateCode=${rateCode}${roomTypeParam}${contextQuery}#history`}>
                    {formatStayDate(rate.stayDate)}
                  </a>
                </td>
                <td>{rate.roomTypeName ?? "Room"}</td>
                <td className="num" style={{ fontWeight: 600 }}>{centsToDisplay(rate.nightlyCents)}</td>
                {rateCode === "APH" ? (
                  <td className="num muted">{centsToDisplay(rate.standardNightlyCents)}</td>
                ) : null}
                {rateCode === "APH" ? (
                  <td className="num">
                    {rate.savingsCents && rate.savingsCents > 0 ? (
                      <span className="delta-down">{centsToDisplay(rate.savingsCents)}</span>
                    ) : <span className="muted">—</span>}
                  </td>
                ) : null}
                <td className="num muted">{centsToDisplay(rate.historicalLowCents)}</td>
                <td className="num muted tiny">{relativeTime(rate.observedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <HotelProfileSection
        slug={slug}
        name={property.name}
        roomCount={property.roomCount}
        includesExpressPass={property.includesExpressPass}
      />
    </main>
  );
}
