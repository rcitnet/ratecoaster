"use client";

import { useState } from "react";
import { centsToDisplay, type CurrentRate } from "@ratecoaster/shared";
import { Parking } from "./Parking";

type Hotel = { slug: string; name: string; transport: string; express: boolean; early: boolean };
export function HotelCompare({
  hotels,
  nights,
  initial,
  rateCode,
}: {
  hotels: Hotel[];
  nights: Pick<CurrentRate, "propertySlug" | "stayDate" | "nightlyCents" | "observedAt">[];
  initial: string;
  rateCode: string;
}) {
  const [selected, setSelected] = useState(hotels.slice(0, 2).map((hotel) => hotel.slug));
  const [date, setDate] = useState(initial);
  const [month, setMonth] = useState(initial.slice(0, 7));
  const [focus, setFocus] = useState(
    nights.find((r) => r.stayDate === initial)?.propertySlug ?? hotels[0]?.slug ?? "",
  );
  const available = nights.filter((r) => r.propertySlug === focus && r.stayDate.startsWith(month));
  const months = [...new Set(nights.map((r) => r.stayDate.slice(0, 7)))].sort();
  const link = (slug: string, day: string) =>
    "/hotels/" + slug + "?rateCode=" + rateCode + "&stayDate=" + day + "#history";
  if (!hotels.length || !months.length) return null;
  return (
    <section className="rc-panel" id="compare">
      <div className="rc-row">
        <h3>Explore a month</h3>
        <select
          className="field"
          aria-label="Calendar hotel"
          value={focus}
          onChange={(e) => setFocus(e.target.value)}
        >
          {hotels.map((h) => (
            <option key={h.slug} value={h.slug}>
              {h.name}
            </option>
          ))}
        </select>
        <select
          className="field"
          aria-label="Calendar month"
          value={month}
          onChange={(e) => {
            const value = e.target.value;
            setMonth(value);
            const first = nights.find((r) => r.propertySlug === focus && r.stayDate.startsWith(value));
            setDate(first?.stayDate ?? value + "-01");
          }}
        >
          {months.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <p className="tiny muted">
        Available nights in this date window · two adults before tax. Select a date to compare hotels.
      </p>
      <div className="rc-month">
        {available.map((r) => (
          <button
            key={r.stayDate}
            aria-pressed={date === r.stayDate}
            title={r.stayDate}
            onClick={() => {
              setDate(r.stayDate);
              if (!selected.includes(focus)) setSelected([focus, ...selected.slice(0, 3)]);
            }}
          >
            {r.stayDate.slice(-2)}
            <b>{centsToDisplay(r.nightlyCents)}</b>
          </button>
        ))}
      </div>
      {!available.length && <p>No tracked rates in this month and window.</p>}
      <details open={false}>
        <summary>Compare up to four hotels · {date}</summary>
        <div className="rc-fields">
          {hotels.map((h) => (
            <label key={h.slug}>
              <span>
                <input
                  type="checkbox"
                  checked={selected.includes(h.slug)}
                  disabled={!selected.includes(h.slug) && selected.length >= 4}
                  onChange={() =>
                    setSelected(
                      selected.includes(h.slug)
                        ? selected.filter((v) => v !== h.slug)
                        : [...selected, h.slug],
                    )
                  }
                />{" "}
                {h.name}
              </span>
            </label>
          ))}
        </div>
        <div className="rc-fields">
          {hotels
            .filter((h) => selected.includes(h.slug))
            .map((h) => {
              const r = nights.find((n) => n.propertySlug === h.slug && n.stayDate === date);
              return (
                <article key={h.slug} className="rc-day">
                  <h3>
                    <a href={link(h.slug, date)}>{h.name}</a>
                  </h3>
                  <strong>{r ? centsToDisplay(r.nightlyCents) : "No tracked rate"}</strong>
                  <p>{h.transport}</p>
                  <p>
                    {h.express ? "Express Unlimited included" : "Express extra"}
                    {h.early && " · Early admission"}
                  </p>
                  <Parking slug={h.slug} />
                </article>
              );
            })}
        </div>
      </details>
      {available.some((r) => r.stayDate === date) && (
        <a className="refresh-text-link" href={link(focus, date)}>
          Open selected night →
        </a>
      )}
    </section>
  );
}
