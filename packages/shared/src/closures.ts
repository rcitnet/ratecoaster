/**
 * Announced closures at Universal Orlando.
 *
 * Hand-maintained, because no feed publishes this in a usable form. Every date
 * is an exact calendar day in Orlando, `to` is the LAST closed day, and a null
 * `to` means Universal has not said when it returns. Expired entries can stay:
 * every helper below ignores them by date.
 *
 * Review this file whenever Universal updates its refurbishment calendar, then
 * bump CLOSURES_REVIEWED_DATE. The closures page prints that date.
 */

export const CLOSURES_REVIEWED_DATE = "2026-12-31";

export interface Closure {
  parkSlug: string;
  parkName: string;
  /** Null when the whole park is closed. */
  attraction: string | null;
  kind: "park" | "ride" | "show" | "dining";
  from: string;
  to: string | null;
  note?: string;
}

const IOA = { parkSlug: "islands-of-adventure", parkName: "Islands of Adventure" } as const;
const USF = { parkSlug: "universal-studios-florida", parkName: "Universal Studios Florida" } as const;
const EPIC = { parkSlug: "epic-universe", parkName: "Epic Universe" } as const;

export const CLOSURES: readonly Closure[] = [
  {
    parkSlug: "volcano-bay",
    parkName: "Volcano Bay",
    attraction: null,
    kind: "park",
    from: "2026-10-26",
    to: "2027-03-31",
    note: "Universal says the water park reopens on or before April 1, 2027.",
  },
  {
    ...IOA,
    attraction: "Jurassic Park River Adventure",
    kind: "ride",
    from: "2026-01-05",
    to: "2027-01-26",
    note: "The return date has already moved more than once.",
  },
  {
    ...IOA,
    attraction: "Popeye & Bluto's Bilge-Rat Barges",
    kind: "ride",
    from: "2027-01-15",
    to: "2027-02-15",
  },
  {
    ...EPIC,
    attraction: "Fyre Drill",
    kind: "ride",
    from: "2027-01-25",
    to: "2027-02-04",
  },
  {
    ...IOA,
    attraction: "Dudley Do-Right's Ripsaw Falls",
    kind: "ride",
    from: "2027-02-17",
    to: "2027-02-21",
  },
  {
    ...USF,
    attraction: "Po Live!",
    kind: "show",
    from: "2026-10-03",
    to: null,
  },
  {
    ...USF,
    attraction: "Finnegan's Bar & Grill",
    kind: "dining",
    from: "2026-01-12",
    to: null,
  },
];

function covers(closure: Closure, date: string): boolean {
  return closure.from <= date && (closure.to === null || date <= closure.to);
}

/** Trademark symbols and curly apostrophes differ between every source. */
function normalize(name: string): string {
  return name
    .replace(/[™®©]/g, "")
    .replace(/[‘’]/g, "'")
    .trim()
    .toLowerCase();
}

/** The whole-park closure covering `date`, if there is one. */
export function parkClosureOn(parkSlug: string, date: string): Closure | null {
  return (
    CLOSURES.find(
      (closure) =>
        closure.kind === "park" && closure.parkSlug === parkSlug && covers(closure, date)
    ) ?? null
  );
}

/** The announced refurbishment covering `date` for one attraction, if any. */
export function attractionClosureOn(
  parkSlug: string,
  attractionName: string,
  date: string
): Closure | null {
  const name = normalize(attractionName);
  return (
    CLOSURES.find(
      (closure) =>
        closure.attraction !== null &&
        closure.parkSlug === parkSlug &&
        normalize(closure.attraction) === name &&
        covers(closure, date)
    ) ?? null
  );
}

/** Closures touching any day from `from` to `to`, whole parks first. */
export function closuresBetween(from: string, to: string): Closure[] {
  return CLOSURES.filter(
    (closure) => closure.from <= to && (closure.to === null || closure.to >= from)
  ).sort(
    (a, b) =>
      Number(b.kind === "park") - Number(a.kind === "park") || a.from.localeCompare(b.from)
  );
}

function shortDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${iso}T00:00:00Z`));
}

/** "Jan 15, 2027 to Feb 15, 2027", or an open-ended equivalent. */
export function closureDateLabel(closure: Closure): string {
  return closure.to
    ? `${shortDate(closure.from)} to ${shortDate(closure.to)}`
    : `Since ${shortDate(closure.from)}, no return date announced`;
}

/** The first day it is expected back, for "Closed until ..." copy. */
export function closureReturnLabel(closure: Closure): string | null {
  if (!closure.to) return null;
  const next = new Date(`${closure.to}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return shortDate(next.toISOString().slice(0, 10));
}

/** Calendar date in a park's own timezone. */
export function parkLocalDate(timezone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
