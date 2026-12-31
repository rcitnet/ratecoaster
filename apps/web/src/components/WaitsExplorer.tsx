"use client";

import { useRouter } from "next/navigation";
import { RIDES, storedList } from "./TripTools";
import { useEffect, useRef, useMemo, useState } from "react";
import {
  attractionClosureOn,
  closureReturnLabel,
  deriveParkState,
  formatParkHours,
  formatParkTime,
  parkClosureOn,
  parkLocalDate,
  parkStateMessage,
  type AttractionKind,
  type LiveWait,
  type LiveWaitsResponse,
} from "@ratecoaster/shared";
import { RideImage } from "@/components/RideImage";

type WebWait = LiveWait & { imageSrc: string | null };
type WebParkEntry = Omit<LiveWaitsResponse["parks"][number], "waits"> & { waits: WebWait[] };
type WebWaitsData = Omit<LiveWaitsResponse, "parks"> & { parks: WebParkEntry[] };

const PARK_COLORS: Record<string, string> = {
  "universal-studios-florida": "#3355ee",
  "islands-of-adventure": "#0fb5a5",
  "epic-universe": "#e6218c",
  "volcano-bay": "#ff6a45",
  "universal-studios-hollywood": "#8b5cf6",
  "universal-kids-resort": "#ffc53d",
};

function relativeTime(iso: string, now: number): string {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.round(hours / 24)} days ago`;
}

type SortOption = "wait-asc" | "wait-desc" | "name-asc" | "name-desc";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "wait-asc", label: "Shortest wait" },
  { value: "wait-desc", label: "Longest wait" },
  { value: "name-asc", label: "Name A–Z" },
  { value: "name-desc", label: "Name Z–A" },
];

const KIND_ORDER: AttractionKind[] = ["ride", "show", "meet-and-greet", "other"];
const KIND_LABELS: Record<AttractionKind, string> = {
  ride: "Ride",
  show: "Show",
  "meet-and-greet": "Meet & greet",
  other: "Other",
};

function waitClass(minutes: number | null, status: string): string {
  if (status !== "operating" || minutes === null) return "w-off";
  if (minutes <= 20) return "w-low";
  if (minutes <= 45) return "w-mid";
  return "w-high";
}

function statusLabel(status: string): string {
  if (status === "unknown") return "Stale";
  if (status === "operating") return "Open";
  if (status === "down") return "Down";
  if (status === "refurbishment") return "Refurb";
  return "Closed";
}

function waitValue(attraction: LiveWait) {
  return attraction.status === "operating" && attraction.waitMinutes !== null
    ? attraction.waitMinutes
    : null;
}

function compareNames(left: LiveWait, right: LiveWait) {
  return left.attractionName.localeCompare(right.attractionName, undefined, { sensitivity: "base" });
}

function compareNullable(left: number | null, right: number | null, direction: 1 | -1) {
  if (left === null && right === null) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return (left - right) * direction;
}

const SORTERS: Record<SortOption, (left: LiveWait, right: LiveWait) => number> = {
  "wait-asc": (left, right) =>
    compareNullable(waitValue(left), waitValue(right), 1) || compareNames(left, right),
  "wait-desc": (left, right) =>
    compareNullable(waitValue(left), waitValue(right), -1) || compareNames(left, right),
  "name-asc": compareNames,
  "name-desc": (left, right) => compareNames(right, left),
};

export function WaitsExplorer({
  data: snapshot,
  favoritesOnly,
  initialParkSlug,
}: {
  data: WebWaitsData;
  initialParkSlug?: string;
  favoritesOnly: boolean;
}) {
  const router = useRouter();
  const [now, setNow] = useState(() => Date.parse(snapshot.fetchedAt));
  const [favorites,setFavorites] = useState<string[]>([]);
  const [onlyFavorites,setOnlyFavorites] = useState(favoritesOnly);
  const [height,setHeight] = useState("");
  const [access,setAccess] = useState("");
  const [express,setExpress] = useState(false);
  const [alerts,setAlerts] = useState(false);
  const [message,setMessage] = useState("");
  const previous = useRef(new Map<string,string>());
  const key = RIDES;
  useEffect(() => {
    setFavorites(storedList(key));
    setNow(Date.now());
    const refresh = () => { setNow(Date.now()); if (!document.hidden) router.refresh(); };
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange",refresh);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange",refresh); };
  },[router]);
  const data = useMemo(() => ({...snapshot, parks:snapshot.parks.map((entry) => {
    const closed = deriveParkState({...entry,now:new Date(now),parkClosed:!!parkClosureOn(entry.park.slug,parkLocalDate(entry.park.timezone,new Date(now)))}) === "closed";
    return {...entry, waits:entry.waits.map((w) => {
      const stale = now - Date.parse(w.observedAt) > 30*60000;
      if ((!closed && !stale) || w.status === "refurbishment") return w;
      return {...w, waitMinutes:null, singleRiderMinutes:null, status:closed ? "closed" as const : "unknown" as const};
    })};
  })}),[snapshot,now]);
  useEffect(() => {
    for (const w of data.parks.flatMap((entry) => entry.waits)) {
      const last = previous.current.get(w.attractionSlug);
      if (alerts && favorites.includes(w.attractionSlug) && last && ["closed","down","refurbishment"].includes(last) && w.status === "operating") {
        const body = w.attractionName + " is open again at " + w.parkName;
        setMessage(body);
        if ("Notification" in window && Notification.permission === "granted") {
          try { new Notification("Ride reopened", {body}); } catch { /* in-page alert remains */ }
        }
      }
      if (w.status !== "unknown") previous.current.set(w.attractionSlug,w.status);
    }
  },[data,alerts,favorites]);
  function favorite(slug:string) {
    const next = favorites.includes(slug) ? favorites.filter((v) => v!==slug) : [...favorites,slug];
    setFavorites(next);
    try {localStorage.setItem(key,JSON.stringify(next));} catch {setMessage("Favorites are available in this tab only.");}
  }
  const validInitialPark = data.parks.some(({ park }) => park.slug === initialParkSlug)
    ? initialParkSlug ?? null
    : null;
  const [parkSlug, setParkSlug] = useState<string | null>(validInitialPark);
  const [attractionKind, setAttractionKind] = useState<AttractionKind | null>("ride");
  const [rideType, setRideType] = useState<string | null>(null);
  const [sort, setSort] = useState<SortOption>("wait-asc");
  const [query, setQuery] = useState("");

  const parkAttractions = useMemo(
    () =>
      data.parks
        .filter(({ park }) => !parkSlug || park.slug === parkSlug)
        .flatMap(({ waits }) => waits),
    [data, parkSlug]
  );

  const availableKinds = useMemo(
    () =>
      [...new Set(parkAttractions.map((attraction) => attraction.kind))].sort(
        (left, right) => KIND_ORDER.indexOf(left) - KIND_ORDER.indexOf(right)
      ),
    [parkAttractions]
  );

  const availableRideTypes = useMemo(() => {
    const values = new Map<string, string>();
    for (const attraction of parkAttractions) {
      for (const type of attraction.attractionTypes) values.set(type.key, type.label);
    }
    return [...values].map(([key, label]) => ({ key, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [parkAttractions]);

  const tags = (field:"accessibility"|"heightRequirements") => [...new Set(parkAttractions.flatMap((r) => r[field].map((tag) => tag.label)))].sort();
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const filtered = useMemo(
    () =>
      parkAttractions
        .filter((w) => (!onlyFavorites || favorites.includes(w.attractionSlug)) && (!express || w.expressPass === true)
          && (!height || w.heightRequirements.some((tag) => tag.label === height))
          && (!access || w.accessibility.some((tag) => tag.label === access)))
        .filter((attraction) => !attractionKind || attraction.kind === attractionKind)
        .filter(
          (attraction) =>
            !rideType || attraction.attractionTypes.some((type) => type.key === rideType)
        )
        .filter((attraction) => {
          if (!normalizedQuery) return true;
          const searchable = [
            attraction.attractionName,
            attraction.land ?? "",
            KIND_LABELS[attraction.kind],
            ...attraction.attractionTypes.map((type) => type.label),
          ]
            .join(" ")
            .toLocaleLowerCase();
          return searchable.includes(normalizedQuery);
        })
        .sort(SORTERS[sort]),
    [attractionKind, normalizedQuery, parkAttractions, rideType, sort, height, access, onlyFavorites, favorites, express]
  );

  const filteredIds = useMemo(
    () => new Set(filtered.map((attraction) => attraction.attractionId)),
    [filtered]
  );
  const visibleParks = data.parks
    .filter(({ park }) => !parkSlug || park.slug === parkSlug)
    .map((entry) => ({
      ...entry,
      waits: entry.waits.filter((attraction) => filteredIds.has(attraction.attractionId)).sort(SORTERS[sort]),
    }))
    .filter(({ waits }) => waits.length > 0);
  const allOpen = filtered.filter(
    (attraction) => attraction.status === "operating" && attraction.waitMinutes !== null
  );
  const busiest = [...allOpen].sort((a, b) => (b.waitMinutes ?? 0) - (a.waitMinutes ?? 0))[0];

  function choosePark(nextPark: string | null) {
    setParkSlug(nextPark);
    setRideType(null);
    setHeight(""); setAccess("");
    const url = nextPark ? `/waits?park=${encodeURIComponent(nextPark)}` : "/waits";
    window.history.replaceState(null, "", url);
  }

  function clearFilters() {
    setParkSlug(null);
    setAttractionKind("ride");
    setRideType(null);
    setHeight(""); setAccess("");
    setSort("wait-asc");
    setQuery(""); setExpress(false); setOnlyFavorites(false);
    window.history.replaceState(null, "", "/waits");
  }

  const hasCustomFilters = Boolean(
    express || onlyFavorites || height || access || parkSlug || attractionKind !== "ride" || rideType || sort !== "wait-asc" || query
  );

  return (
    <>
      <div className="waits-toolbar" aria-label="Attraction filters">
        <div className="waits-filter-grid">
          <label className="waits-field waits-field-search" htmlFor="waits-search">
            <span>Search</span>
            <input
              id="waits-search"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Ride, show, or land"
            />
          </label>

          <label className="waits-field" htmlFor="waits-park">
            <span>Park</span>
            <select
              id="waits-park"
              value={parkSlug ?? ""}
              onChange={(event) => choosePark(event.target.value || null)}
            >
              <option value="">All parks</option>
              {data.parks.map(({ park }) => (
                <option key={park.id} value={park.slug}>{park.name}</option>
              ))}
            </select>
          </label>

          <label className="waits-field" htmlFor="waits-sort">
            <span>Sort by</span>
            <select
              id="waits-sort"
              value={sort}
              onChange={(event) => setSort(event.target.value as SortOption)}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </label>

          <label className="waits-field" htmlFor="waits-category">
            <span>Category</span>
            <select
              id="waits-category"
              value={attractionKind ?? ""}
              onChange={(event) => setAttractionKind((event.target.value || null) as AttractionKind | null)}
            >
              <option value="">All categories</option>
              {availableKinds.map((kind) => (
                <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>
              ))}
            </select>
          </label>

          {availableRideTypes.length > 0 ? (
            <label className="waits-field" htmlFor="waits-ride-type">
              <span>Ride type</span>
              <select
                id="waits-ride-type"
                value={rideType ?? ""}
                onChange={(event) => setRideType(event.target.value || null)}
              >
                <option value="">All ride types</option>
                {availableRideTypes.map((type) => (
                  <option key={type.key} value={type.key}>{type.label}</option>
                ))}
              </select>
            </label>
          ) : null}
        </div>

        <div className="rc-fields">
          <label>Height requirement<select className="field" value={height} onChange={(e) => setHeight(e.target.value)}>
            <option value="">All heights</option>{tags("heightRequirements").map((v) => <option key={v}>{v}</option>)}
          </select></label>
          <label>Accessibility<select className="field" value={access} onChange={(e) => setAccess(e.target.value)}>
            <option value="">All options</option>{tags("accessibility").map((v) => <option key={v}>{v}</option>)}
          </select></label>
          <label><span><input type="checkbox" checked={express} onChange={() => setExpress(!express)}/> Express eligible</span></label>
          <label><span><input type="checkbox" checked={onlyFavorites} onChange={() => setOnlyFavorites(!onlyFavorites)}/> Favorites ({favorites.length})</span></label>
          <button className="btn btn-ghost btn-sm" aria-pressed={alerts} onClick={async () => {
            setAlerts(!alerts);
            setMessage(alerts ? "" : "Favorite reopening alerts are on while this board is visible.");
            if (!alerts && "Notification" in window && Notification.permission === "default") {
              try { await Notification.requestPermission(); } catch { /* in-page alerts */ }
            }
          }}>{alerts ? "Stop alerts" : "Alert on reopening"}</button>
        </div>
        <div role="status">{message}</div>
        <div className="waits-toolbar-foot">
          <span className="tiny muted">Refreshes every minute while visible. Favorite a ride for reopening alerts.</span>
          {hasCustomFilters ? (
            <button type="button" className="waits-clear" onClick={clearFilters}>Reset filters</button>
          ) : null}
        </div>
      </div>

      <div className="waits-results-head">
        <strong>{filtered.length} attraction{filtered.length === 1 ? "" : "s"}</strong>
        <span className="tiny muted">Board checked {relativeTime(data.fetchedAt,now)} · readings older than 30 min excluded</span>
      </div>

      {allOpen.length > 0 ? (
        <div className="waits-summary">
          <div className="waits-stat">
            <span>Open now</span>
            <strong>{allOpen.length}</strong>
          </div>
          <div className="waits-stat">
            <span>Average wait</span>
            <strong>{Math.round(allOpen.reduce((sum, wait) => sum + (wait.waitMinutes ?? 0), 0) / allOpen.length)}m</strong>
          </div>
          <div className="waits-stat waits-stat-wide">
            <span>Longest right now</span>
            <strong>{busiest?.waitMinutes}m</strong>
            <small>{busiest?.attractionName}</small>
          </div>
          <div className="waits-stat">
            <span>15 min or less</span>
            <strong>{allOpen.filter((wait) => (wait.waitMinutes ?? 99) <= 15).length}</strong>
          </div>
        </div>
      ) : null}

      {visibleParks.length > 0 ? visibleParks.map(({ park, waits, hours }) => {
        const allParkWaits = data.parks.find((entry) => entry.park.id === park.id)?.waits ?? [];
        const allParkOpen = allParkWaits.filter(
          (wait) => wait.status === "operating" && wait.waitMinutes !== null
        );
        const parkDate = parkLocalDate(park.timezone);
        const closure = parkClosureOn(park.slug, parkDate);
        const state = deriveParkState({ waits: allParkWaits, hours, parkClosed: closure !== null });
        const todaysHours = formatParkHours(hours, park.timezone);
        const color = PARK_COLORS[park.slug] ?? "#3355ee";
        return (
          <section key={park.slug}>
            <div className="park-head">
              <span className="park-swatch" style={{ background: color }} />
              <div>
                <h2 style={{ margin: 0 }}>{park.name}</h2>
                <div className="tiny muted">
                  {state === "closed"
                    ? `${parkStateMessage(state, 0, 0, hours, park.timezone, new Date(), closure)}${todaysHours ? ` · today ${todaysHours}` : ""}`
                    : `${waits.length} matching · ${allParkOpen.length} currently open${todaysHours ? ` · open ${todaysHours}` : ""}`}
                  {hours?.earlyEntryAt && !closure && " · Early entry " + formatParkTime(hours.earlyEntryAt,park.timezone)}
                </div>
              </div>
            </div>

            <div className="wait-grid">
              {waits.map((wait) => {
                const refurbishment = wait.status === "refurbishment"
                  ? attractionClosureOn(park.slug, wait.attractionName, parkDate)
                  : null;
                const returns = refurbishment ? closureReturnLabel(refurbishment) : null;
                return (
                <article key={wait.attractionId} className="rc-ride">
                <a
                  className="wait-card"
                  href={`/waits/${encodeURIComponent(wait.attractionSlug)}`}
                  aria-label={`See wait history and park map for ${wait.attractionName}`}
                >
                  <RideImage src={wait.imageSrc} />
                  <div className="wait-details">
                    <div className="wait-name">{wait.attractionName}</div>
                    <div className="wait-land">
                      {wait.attractionTypes.length > 0
                        ? wait.attractionTypes.map((type) => type.label).join(" · ")
                        : KIND_LABELS[wait.kind]}
                    </div>
                    <div className="wait-land">
                      {wait.land ?? park.name}
                      {wait.singleRiderMinutes !== null ? ` · single rider ${wait.singleRiderMinutes}m` : ""}
                    </div>
                    <div className="wait-land">Reported {relativeTime(wait.observedAt,now)}</div>
                    {waitValue(wait) !== null && <>
                      {wait.trendMinutes != null && <div className="wait-land">{wait.trendMinutes > 0 ? "↑" : wait.trendMinutes < 0 ? "↓" : "→"} {Math.abs(wait.trendMinutes)}m change · last 10–20 min</div>}
                      {wait.typicalMinutes != null && <div className="wait-land">Typical {wait.typicalMinutes}m · {Math.abs(wait.vsTypicalMinutes ?? 0)}m {(wait.vsTypicalMinutes ?? 0) > 0 ? "above" : (wait.vsTypicalMinutes ?? 0) < 0 ? "below" : "difference"}</div>}
                    </>}
                    {wait.bestRemaining && state !== "closed" && <div className="wait-land">Best remaining hour · {wait.bestRemaining.hour%12 || 12}{wait.bestRemaining.hour>=12 ? "pm" : "am"} · typically {wait.bestRemaining.minutes}m</div>}
                    {returns ? <div className="wait-land">Expected back {returns}</div> : null}
                  </div>
                  <div className={`wait-figure ${waitClass(wait.waitMinutes, wait.status)}`}>
                    {wait.status === "operating" && wait.waitMinutes !== null
                      ? wait.waitMinutes
                      : statusLabel(wait.status)}
                    {wait.status === "operating" && wait.waitMinutes !== null ? <span style={{ fontSize: 13 }}>m</span> : null}
                  </div>
                </a>
                <button className="waits-clear" aria-pressed={favorites.includes(wait.attractionSlug)}
                  aria-label={"Favorite " + wait.attractionName} onClick={() => favorite(wait.attractionSlug)}>
                  {favorites.includes(wait.attractionSlug) ? "♥ Saved" : "♡ Favorite"}
                </button>
                </article>
                );
              })}
            </div>
          </section>
        );
      }) : (
        <div className="notice">
          {!data.parks.length ? "Wait data unavailable. Retrying automatically." : onlyFavorites && !favorites.length ? "No favorites yet. Turn off Favorites and select a heart to save a ride." : "No matching attractions. Try another filter."}
        </div>
      )}
    </>
  );
}
