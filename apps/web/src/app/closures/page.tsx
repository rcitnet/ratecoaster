import {
  CLOSURES_REVIEWED_DATE,
  closureDateLabel,
  closuresBetween,
  parkLocalDate,
  type Closure,
} from "@ratecoaster/shared";
import { PageExplainer } from "@/components/PageExplainer";
import { PageIntro } from "@/components/PageIntro";
import { formatLongDate } from "@/lib/api";
import { breadcrumbSchema, jsonLd, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Universal Orlando ride closures and refurbishments",
  description:
    "Every announced closure at Universal Orlando with its dates: rides, shows and dining at Universal Studios Florida, Islands of Adventure and Epic Universe, plus the Volcano Bay closure.",
  path: "/closures",
});

export const revalidate = 3600;

function ClosureTable({ closures }: { closures: Closure[] }) {
  return (
    <div className="table-wrap" style={{ marginTop: 16 }}>
      <table>
        <thead>
          <tr><th>What</th><th>Where</th><th>Closed</th></tr>
        </thead>
        <tbody>
          {closures.map((closure) => (
            <tr key={`${closure.parkSlug}-${closure.attraction ?? "park"}-${closure.from}`}>
              <td>
                <b>{closure.attraction ?? `All of ${closure.parkName}`}</b>
                {closure.note ? <div className="tiny muted">{closure.note}</div> : null}
              </td>
              <td>{closure.parkName}</td>
              <td>{closureDateLabel(closure)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ClosuresPage() {
  const today = parkLocalDate("America/New_York");
  const upcomingOrCurrent = closuresBetween(today, "9999-12-31");
  const current = upcomingOrCurrent.filter((closure) => closure.from <= today);
  const upcoming = upcomingOrCurrent.filter((closure) => closure.from > today);

  return (
    <main className="section page-refresh">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(breadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Closures", path: "/closures" },
          ])),
        }}
      />
      <PageIntro
        eyebrow="Before you pick your dates"
        title="What’s closed, and until when."
        action={{ href: "/plan", label: "Price a trip around these dates" }}
      >
        <p className="lede" style={{ marginTop: 12 }}>
          Announced refurbishments and closures at Universal Orlando. Last reviewed{" "}
          {formatLongDate(CLOSURES_REVIEWED_DATE)}.
        </p>
      </PageIntro>

      <h2 style={{ marginTop: 32 }}>Closed now</h2>
      {current.length ? <ClosureTable closures={current} /> : <p className="muted">Nothing announced is closed today.</p>}

      <h2 style={{ marginTop: 36 }}>Coming up</h2>
      {upcoming.length ? <ClosureTable closures={upcoming} /> : <p className="muted">No further closures have been announced.</p>}

      <div className="notice" style={{ marginTop: 32 }}>
        <b>Dates move.</b> Universal changes this schedule often, and rides also close without notice
        for weather or repairs. Check{" "}
        <a
          href="https://www.universalorlando.com/web/en/us/plan-your-visit/hours-information/park-hours"
          target="_blank"
          rel="noreferrer noopener"
        >
          <b>Universal’s park hours and closures</b>
        </a>{" "}
        just before you travel, and the <a href="/waits"><b>live wait times</b></a> on the day.
      </div>

      <PageExplainer page="closures" />
    </main>
  );
}
