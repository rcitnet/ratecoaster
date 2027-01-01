/**
 * Publisher and author details shown on bylines, the About page and Article markup.
 *
 * One place on purpose: a byline, an About page and structured data that name
 * an author inconsistently read as separate people to a search engine — and to
 * a reader.
 */
export interface Author {
  id: string;
  name: string;
  path: string;
  role: string;
  bio: string;
}

export const AUTHORS: readonly Author[] = [
  {
    id: "alex-white",
    name: "Alex White",
    path: "/about#alex-white",
    role: "Universal Orlando hotel & pricing contributor",
    bio: "Alex White is a Universal Annual Passholder who tracks on-site hotel rates, passholder discounts and seasonal pricing patterns for RateCoaster.",
  },
  {
    id: "nicole-white",
    name: "Nicole White",
    path: "/about#nicole-white",
    role: "Family trip planning & park strategy contributor",
    bio: "Nicole White plans family Universal trips and writes about tickets, Express Pass tradeoffs, park strategy and visiting with younger kids for RateCoaster.",
  },
  {
    id: "brooklyn-skye",
    name: "Brooklyn Skye",
    path: "/about#brooklyn-skye",
    role: "Universal parks & resort contributor",
    bio: "Brooklyn Skye covers Universal Orlando resorts, Epic Universe planning, live wait trends and park updates for RateCoaster.",
  },
] as const;

/**
 * Deterministic, randomized-order author assignment per guide slug.
 *
 * Never uses runtime randomness: search engines and readers must see the same
 * author every time a guide is crawled or reloaded. Each of the 24 guides is
 * evenly distributed across the three authors (8 each); any new guide falls
 * back to a stable hash of its slug.
 */
const GUIDE_AUTHOR_IDS: Record<string, Author["id"]> = {
  "how-ratecoaster-compares-prices": "alex-white",
  "universal-trip-budget-checklist": "nicole-white",
  "universal-orlando-hotels-compared": "brooklyn-skye",
  "standard-vs-passholder-hotel-rates": "alex-white",
  "universal-annual-pass-hotel-discount-math": "brooklyn-skye",
  "on-site-vs-off-site-universal-orlando": "nicole-white",
  "universal-express-pass-worth-it": "brooklyn-skye",
  "premier-hotel-or-express-pass": "alex-white",
  "universal-express-now-single-ride": "nicole-white",
  "understanding-universal-ticket-pricing": "nicole-white",
  "universal-orlando-annual-pass-prices-epic-universe": "alex-white",
  "universal-orlando-park-to-park-tickets": "brooklyn-skye",
  "cheapest-time-to-visit-universal-orlando": "alex-white",
  "how-far-ahead-to-book-universal": "nicole-white",
  "choosing-dates-with-prices-and-waits": "brooklyn-skye",
  "universal-orlando-price-report-winter-2026-2027": "alex-white",
  "epic-universe-first-visit": "brooklyn-skye",
  "early-park-admission-explained": "nicole-white",
  "reading-wait-times-like-a-local": "alex-white",
  "volcano-bay-what-to-know": "brooklyn-skye",
  "whats-new-universal-orlando-2027": "nicole-white",
  "universal-studios-hollywood-planning": "brooklyn-skye",
  "universal-orlando-with-young-kids": "nicole-white",
  "universal-kids-resort-frisco-guide": "alex-white",
};

function stableSlugIndex(slug: string, count: number): number {
  let hash = 2166136261;
  for (let i = 0; i < slug.length; i++) {
    hash ^= slug.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % count;
}

export function guideAuthor(slug: string): Author {
  const mappedId = GUIDE_AUTHOR_IDS[slug];
  if (mappedId) {
    const match = AUTHORS.find((author) => author.id === mappedId);
    if (match) return match;
  }
  return AUTHORS[stableSlugIndex(slug, AUTHORS.length)]!;
}

export const AUTHOR_NAME = "Alex White, Nicole White, and Brooklyn Skye";
export const AUTHOR_PATH = "/about#authors";
export const AUTHOR_BLURB =
  "RateCoaster is an independent Universal price tracker and planning library written by Universal Annual Passholders who plan park trips for their own families.";

/** Month and year the first price collectors went live. */
export const TRACKING_SINCE = "August 2026";
