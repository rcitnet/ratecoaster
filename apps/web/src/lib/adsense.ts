/** Public AdSense account identifier used by the browser tag and ad units. */
export const ADSENSE_CLIENT = "ca-pub-9805566407128224";

/**
 * Strict allowlist of routes with substantial editorial or calendar content.
 *
 * Using an allowlist rather than a denylist guarantees that account, legal,
 * contact, calculator, 404/error, and newly added utility pages never load
 * `adsbygoogle.js` unless explicitly reviewed and opted in here.
 */
const AD_ELIGIBLE_EXACT = new Set([
  "/",
  "/about",
  "/annual-passes",
  "/closures",
  "/crowd-calendar",
  "/deals",
  "/express-pass",
  "/guides",
  "/hotels",
  "/tickets",
  "/waits",
]);

/** Single-segment detail pages with full editorial guides or hotel profiles. */
const AD_ELIGIBLE_DETAIL_PATTERN = /^\/(?:guides|hotels)\/[a-z0-9-]+$/;

/**
 * Only load AdSense on vetted content and calendar pages — never on account,
 * legal, contact, calculator, thin ride status, or unknown/404 pages.
 */
export function shouldLoadAdSense(pathname: string): boolean {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  if (AD_ELIGIBLE_EXACT.has(normalized)) return true;
  return AD_ELIGIBLE_DETAIL_PATTERN.test(normalized);
}
