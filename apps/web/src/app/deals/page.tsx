import { orlandoRateWindows } from "@/lib/rate-windows";
import { parkLocalDate, centsToDisplay, RATE_CODE_LABELS, type CurrentRate } from "@ratecoaster/shared";
import { getPublicClient, relativeTime, safe, formatLongDate } from "@/lib/api";
import { PageExplainer } from "@/components/PageExplainer";
import { PageIntro } from "@/components/PageIntro";
import { breadcrumbSchema, jsonLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Universal Orlando Hotel Price Drops & Passholder (UOAP) Deals",
  description:
    "Track recent Universal Orlando hotel price drops, recorded lows and newly released Annual Passholder (UOAP/APH) room rates across all resorts.",
  path: "/deals",
});
export const revalidate = 300;

export default async function Deals() {
  const client = getPublicClient(300);
  const today = parkLocalDate("America/New_York");
  const feeds = await Promise.all(
    (["STANDARD", "APH"] as const).flatMap((rateCode) =>
      orlandoRateWindows(client, today, rateCode, rateCode === "APH").map((feed) =>
        safe(feed, null),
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
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(
            breadcrumbSchema([
              { name: "Home", path: "/" },
              { name: "Hotel deals", path: "/deals" },
            ])
          ),
        }}
      />
      <PageIntro
        eyebrow="Universal Orlando · Updated throughout the week"
        title="Hotel deals worth checking."
        action={{ href: "/hotels", label: "Compare all 365 nights" }}
      >
        <p className="lede" style={{ marginTop: 12 }}>
          Recent Universal Orlando room price drops, new recorded lows, and newly released Annual
          Passholder (APH) nights. Rates show the lowest available room per hotel, night and rate
          plan for two adults before taxes and fees.
        </p>
      </PageIntro>
      {feeds.some((f) => !f) && <p className="notice">Some pricing data is temporarily unavailable.</p>}
      {sections.map(([title, copy, items]) => (
        <section key={title} className="rc-panel">
          <h2>{title}</h2>
          <p>{copy}</p>
          {!items.length && <p className="muted">No matching offers in the latest data.</p>}
          {items.slice(0, 12).map((r) => (
            <a
              className="rc-line"
              rel="nofollow"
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
      <PageExplainer page="deals" />
    </main>
  );
}
