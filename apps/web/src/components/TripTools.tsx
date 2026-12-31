"use client";

import { useEffect, useState } from "react";
import { centsToDisplay, type TripQuote } from "@ratecoaster/shared";
import { addIsoDays } from "@/lib/trip-form";
import { expressOptions, realDate } from "@/lib/planning";

const TRIP = "ratecoaster.active.v1";
const SAVED = "ratecoaster.trips.v1";
export const RIDES = "ratecoaster.rides.v1";
const PARKS = [
  "Choose a park",
  "Universal Studios Florida",
  "Islands of Adventure",
  "Epic Universe",
  "Volcano Bay",
  "Rest / travel",
];
const PARK_SLUGS = [
  "",
  "universal-studios-florida",
  "islands-of-adventure",
  "epic-universe",
  "volcano-bay",
];

export function storedList(key: string): string[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(data) ? data.filter((v): v is string => typeof v === "string") : [];
  } catch {
    return [];
  }
}

export function parseTrip(link: string) {
  if (!link.startsWith("/plan?")) return null;
  const params = new URLSearchParams(link.slice(6));
  const start = params.get("checkIn") ?? "";
  const end = params.get("checkOut") ?? "";
  if (!realDate(start) || !realDate(end) || end <= start) return null;
  const adults = Number(params.get("adults"));
  const kids = Number(params.get("children"));
  const label =
    start +
    " → " +
    end +
    " · " +
    adults +
    (adults === 1 ? " adult" : " adults") +
    (kids ? " · " + kids + (kids === 1 ? " child" : " children") : "");
  return { start, end, params, label };
}

export function activeTrip() {
  return parseTrip(storedList(TRIP)[0] ?? "");
}

export function useTripLink() {
  const [link, setLink] = useState("");
  useEffect(() => {
    function sync() {
      setLink(storedList(TRIP)[0] ?? "");
    }
    sync();
    window.addEventListener("trip-change", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("trip-change", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);
  return link;
}

export function tripDestination(path: string, link: string) {
  const trip = parseTrip(link);
  if (!trip) return path;
  const { start, params } = trip;
  if (path === "/plan") return link;
  if (path === "/hotels")
    return (
      path +
      "?date=" +
      start +
      "&rateCode=" +
      (params.get("passMode")?.startsWith("aph") ? "APH" : "STANDARD")
    );
  if (path === "/tickets" || path === "/express-pass")
    return path + "?date=" + addIsoDays(start, Number(params.get("firstParkOffset") ?? 0));
  if (path === "/crowd-calendar") return path + "?month=" + start.slice(0, 7);
  return path;
}

export function TripRibbon() {
  const link = useTripLink();
  const trip = parseTrip(link);
  if (!trip) return null;
  return (
    <nav className="trip-strip" aria-label="Active trip">
      <a href={link}>
        <b>My trip</b> · {trip.label}
      </a>
      <a href={tripDestination("/hotels", link)}>Hotels</a>
      <a href={tripDestination("/tickets", link)}>Tickets</a>
      <a href={tripDestination("/crowd-calendar", link)}>Park hours</a>
      <a href={link + "#express"}>Express</a>
      <button
        className="waits-clear"
        onClick={() => {
          try {
            localStorage.removeItem(TRIP);
            window.dispatchEvent(new Event("trip-change"));
          } catch {}
        }}
      >
        Clear
      </button>
    </nav>
  );
}

export function TripActions({ link, nights, initial }: { link: string; nights: number; initial: string }) {
  const [days, setDays] = useState(() =>
    Array.from({ length: nights + 1 }, (_, i) => Number(initial[i]) || 0),
  );
  const [message, setMessage] = useState("");
  const url = link + "&itinerary=" + days.join("");
  const trip = parseTrip(link)!;
  useEffect(() => {
    try {
      localStorage.setItem(TRIP, JSON.stringify([url]));
      window.dispatchEvent(new Event("trip-change"));
    } catch {}
  }, [url]);
  function save() {
    try {
      localStorage.setItem(SAVED, JSON.stringify([...new Set([url, ...storedList(SAVED)])]));
      setMessage("Saved on this device. Find it in your account.");
    } catch {
      setMessage("Storage is unavailable. Copy the link instead.");
    }
  }
  async function copy() {
    try {
      await navigator.clipboard.writeText(location.origin + url);
      setMessage("Trip link copied. Prices refresh when opened.");
    } catch {
      setMessage(location.origin + url);
    }
  }
  return (
    <section className="rc-panel">
      <div className="rc-row">
        <h3>Day-by-day itinerary</h3>
        <button className="btn btn-primary btn-sm" onClick={save}>
          Save trip
        </button>
        <button className="btn btn-ghost btn-sm" onClick={copy}>
          Copy trip link
        </button>
        <a href="/account">Saved trips</a>
      </div>
      <p className="tiny muted">
        Assign parks for your group. These notes travel with your link and do not change the ticket quote.
        Check access and hours for each day.
      </p>
      <div className="rc-fields">
        {days.map((park, i) => {
          const date = addIsoDays(trip.start, i);
          return (
            <label key={date}>
              {date}
              <select
                className="field"
                value={park}
                onChange={(e) => setDays(days.map((v, j) => (i === j ? Number(e.target.value) : v)))}
              >
                {PARKS.map((name, k) => (
                  <option key={name} value={k}>
                    {name}
                  </option>
                ))}
              </select>
              {PARK_SLUGS[park] && (
                <a
                  href={
                    "/crowd-calendar?park=" +
                    PARK_SLUGS[park] +
                    "&month=" +
                    date.slice(0, 7) +
                    "#day-" +
                    date
                  }
                >
                  Hours &amp; events ↗
                </a>
              )}
            </label>
          );
        })}
      </div>
      <div role="status" className="tiny">
        {message}
      </div>
    </section>
  );
}

export function SavedTrips() {
  const [links, setLinks] = useState<string[]>([]);
  const [rides, setRides] = useState<string[]>([]);
  const [stays, setStays] = useState<string[]>([]);
  useEffect(() => {
    setLinks(storedList(SAVED));
    setRides(storedList(RIDES));
    setStays(storedList("ratecoaster.saved-stays.v1"));
  }, []);
  return (
    <section className="rc-panel">
      <h2>Saved on this device</h2>
      {links.map((link) => (
        <div className="rc-row" key={link}>
          <a href={parseTrip(link) ? link : "/plan"}>{parseTrip(link)?.label}</a>
          <button
            className="waits-clear"
            onClick={() => {
              const next = links.filter((l) => l !== link);
              setLinks(next);
              try {
                localStorage.setItem(SAVED, JSON.stringify(next));
              } catch {}
            }}
          >
            Remove
          </button>
        </div>
      ))}
      {!links.length && (
        <p>
          <a href="/plan">Plan and save your first trip →</a>
        </p>
      )}
      <div className="rc-row">
        <a href="/waits?favorites=1">{rides.length} favorite rides</a>
        {stays.map((slug) => (
          <a key={slug} href={"/hotels/" + encodeURIComponent(slug)}>
            {slug.replaceAll("-", " ")}
          </a>
        ))}
      </div>
    </section>
  );
}

export function ExpressComparison({
  trip,
  prices,
  start,
  count,
  crowd,
}: {
  trip: TripQuote;
  prices: Record<string, number>;
  start: string;
  count: number;
  crowd: Record<string, string>;
}) {
  const dates = Array.from({ length: trip.tripDays }, (_, i) => addIsoDays(trip.checkIn, i));
  const [selected, setSelected] = useState(dates.filter((d) => d >= start && d < addIsoDays(start, count)));
  const { options, basic } = expressOptions(trip, selected, prices);
  const lowest = options[0]?.cost;
  return (
    <section className="rc-panel" id="express">
      <p className="refresh-eyebrow">Hotel + Express · {trip.adults + trip.children} guests</p>
      <h2>Would an Express hotel save you money?</h2>
      <p>
        Choose days at Studios Florida and Islands of Adventure. Hotel Express Unlimited covers both through
        checkout. Epic Universe and Volcano Bay are excluded.
      </p>
      <div className="rc-fields">
        {dates.map((date) => (
          <label className="rc-day" key={date}>
            <span>
              <input
                type="checkbox"
                checked={selected.includes(date)}
                onChange={() =>
                  setSelected(
                    selected.includes(date) ? selected.filter((d) => d !== date) : [...selected, date],
                  )
                }
              />{" "}
              {date}
            </span>
            <b>{prices[date] != null ? centsToDisplay(prices[date]) + " each" : "Price unavailable"}</b>
            {crowd[date] && <small>Studios · {crowd[date]} demand</small>}
          </label>
        ))}
      </div>
      {options.map((o) => (
        <div className="rc-line" key={o.label}>
          <div>
            <b>{o.label}</b>
            <small>{o.hotel}</small>
          </div>
          <strong>{o.cost === null ? "Missing pass price" : centsToDisplay(o.cost)}</strong>
          {lowest != null && o.cost != null && o.cost > lowest && (
            <span>+{centsToDisplay(o.cost - lowest)}</span>
          )}
        </div>
      ))}
      {basic && (
        <p>
          Skip Express at {basic.propertyName} · <b>{centsToDisplay(basic.subtotalCents)}</b>
          {lowest != null && lowest > basic.subtotalCents
            ? " · save " + centsToDisplay(lowest - basic.subtotalCents)
            : ""}
        </p>
      )}
      <p className="tiny muted">
        Uses tracked rooms and separate one-day, two-park Unlimited passes. Split stays include the move day
        and purchased passes on other selected days. Hotel tax where supplied. Admission, parking and pass
        tax extra. <a href="/express-pass">All Express products →</a>
      </p>
    </section>
  );
}
