import { addIsoDays } from "@/lib/trip-form";
import { parkLocalDate, centsToDisplay, RATE_CODE_LABELS, type CurrentRate } from "@ratecoaster/shared";
import { getPublicClient, relativeTime, safe, formatLongDate } from "@/lib/api";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Orlando hotel price drops and passholder deals",
  description: "Explore recently lowered prices, recorded lows and newly tracked Annual Passholder offers.",
  path: "/deals",
});
export const revalidate = 300;

export default async function Deals() {
  const client = getPublicClient(300);
  const today = parkLocalDate("America/New_York");
  // Each fetch fits in the same cache budget as the quarterly hotel grid.
  const feeds = await Promise.all(
    (["STANDARD", "APH"] as const).flatMap((rateCode) =>
      [0, 90, 180, 270].map((offset) =>
        safe(
          client
            .listRates({
              destination: "universal-orlando",
              rateCode,
              limit: 1500,
              firstSeen: rateCode === "APH" ? "1" : undefined,
              from: addIsoDays(today, offset),
              to: addIsoDays(today, offset === 270 ? 364 : offset + 89),
            })
            .then((r) => r.items),
          null,
        ),
      ),
    ),
  );
  const rates = feeds.flatMap((r) => r ?? []);
  const week = Date.now() - 7 * 86400000;
  const sections: [string, string, CurrentRate[]][] = [
    [
      "Biggest price drops",
      "Last seven days · compared with the previous price for this room",
      rates
        .filter((r) => (r.changeCents ?? 0) < 0 && Date.parse(r.changedAt ?? "") >= week)
        .sort((a, b) => a.changeCents! - b.changeCents!),
    ],
    [
      "At a recorded low",
      "The lowest observed price for this room and date after a price change",
      rates
        .filter((r) => r.historicalLowCents === r.nightlyCents && (r.changeCents ?? 0) < 0)
        .sort((a, b) => a.nightlyCents - b.nightlyCents),
    ],
    [
      "New passholder offers",
      "First seen in the last seven days · actual release dates may differ",
      rates
        .filter((r) => r.rateCode === "APH" && Date.parse(r.firstSeenAt ?? "") >= week)
        .sort((a, b) => b.firstSeenAt!.localeCompare(a.firstSeenAt!)),
    ],
  ];
  return (
    <main className="section page-refresh">
      <p className="refresh-eyebrow">Universal Orlando · Updated throughout the week</p>
      <h1>Hotel deals worth checking</h1>
      <p>
        Lowest available room per hotel, night and rate plan for two adults. Before taxes and fees.{" "}
        <a href="/hotels">Compare all nights →</a>
      </p>
      {feeds.some((f) => !f) && <p className="notice">Some pricing data is temporarily unavailable.</p>}
      {sections.map(([title, copy, items]) => (
        <section key={title} className="rc-panel">
          <h2>{title}</h2>
          <p>{copy}</p>
          {!items.length && <p className="muted">No matching offers in the latest data.</p>}
          {items.slice(0, 12).map((r) => (
            <a
              className="rc-line"
              key={r.propertyId + r.rateCode + r.stayDate}
              href={
                "/hotels/" +
                r.propertySlug +
                "?rateCode=" +
                r.rateCode +
                "&stayDate=" +
                r.stayDate +
                "#history"
              }
            >
              <div>
                <b>{r.propertyName}</b>
                <small>
                  {formatLongDate(r.stayDate)} · {RATE_CODE_LABELS[r.rateCode]} · checked{" "}
                  {relativeTime(r.observedAt)}
                </small>
              </div>
              {(r.changeCents ?? 0) < 0 && (
                <span className="badge badge-deal">Down {centsToDisplay(-r.changeCents!)}</span>
              )}
              <strong>
                {r.isEstimated && "Est. "}
                {centsToDisplay(r.nightlyCents)} →
              </strong>
            </a>
          ))}
        </section>
      ))}
    </main>
  );
}
