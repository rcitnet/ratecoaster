import { parkLocalDate } from "@ratecoaster/shared";
import { AdSlot } from "@/components/AdSlot";
import {
  AnnualPassExplorer,
  type AnnualPassMarketBenchmarks,
} from "@/components/AnnualPassExplorer";
import { PageExplainer } from "@/components/PageExplainer";
import { PageIntro } from "@/components/PageIntro";
import { getPublicClient, safe } from "@/lib/api";
import { orlandoRateWindows } from "@/lib/rate-windows";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Universal Orlando Annual Passes & Epic Universe prices (2026–2027)",
  description:
    "Compare Bronze, Silver, Gold and Platinum Universal Orlando Annual Pass prices with Epic Universe access, Florida Resident vs out-of-state rates, reservation rules, and live break-even math.",
  path: "/annual-passes",
});

export const revalidate = 300;

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[mid]!
    : Math.round((sorted[mid - 1]! + sorted[mid]!) / 2);
}

async function loadMarketBenchmarks(): Promise<AnnualPassMarketBenchmarks> {
  const client = getPublicClient(300);
  const today = parkLocalDate("America/New_York");
  const [epicCalendar, threeDayCalendar, aphWindows] = await Promise.all([
    safe(
      client.ticketCalendar({ productSlug: "uor-1-day-epic-universe", guestCategory: "adult" }),
      []
    ),
    safe(
      client.ticketCalendar({ productSlug: "uor-3-day-park-to-park", guestCategory: "adult" }),
      []
    ),
    safe(Promise.all(orlandoRateWindows(client, today, "APH")), []),
  ]);

  const epicPrices = epicCalendar
    .filter((day) => day.available && day.priceCents !== null)
    .map((day) => day.priceCents!);
  const threeDayPrices = threeDayCalendar
    .filter((day) => day.available && (day.totalCents ?? day.priceCents) !== null)
    .map((day) => (day.totalCents ?? day.priceCents)!);
  const aphSavings = aphWindows
    .flat()
    .filter((rate) => rate.available && rate.savingsCents !== null && rate.savingsCents > 0)
    .map((rate) => rate.savingsCents!);

  return {
    epicOneDayMedianCents: median(epicPrices),
    epicOneDayLowCents: epicPrices.length > 0 ? Math.min(...epicPrices) : null,
    threeDayPtpMedianCents: median(threeDayPrices),
    aphHotelNightlySavingMedianCents: median(aphSavings),
  };
}

export default async function AnnualPassesPage() {
  const benchmarks = await loadMarketBenchmarks();

  return (
    <main className="section page-refresh calendar-refresh">
      <PageIntro
        eyebrow="Universal Orlando Pass Members"
        title="Annual Passes with Epic Universe."
        action={{ href: "/plan?rateCode=APH&passIncludesEpic=true", label: "Plan a Pass Member trip" }}
      >
        <p className="lede" style={{ marginTop: 12 }}>
          Universal renamed its four tiers to Bronze, Silver, Gold and Platinum and added 3-Park
          and 4-Park Epic Universe passes (visits from January 4, 2027). Compare every price, perk,
          and live break-even below.
        </p>
      </PageIntro>

      <div className="notice"><a href="/crowd-calendar?park=epic-universe#hours"><b>Check monthly pass blockouts, hours and events →</b></a></div>
      <AnnualPassExplorer benchmarks={benchmarks} />

      <AdSlot
        placement="annual-passes-after-explorer"
        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_TICKETS}
      />

      <PageExplainer page="annualPasses" />
    </main>
  );
}
