"use client";

import { useEffect, useState } from "react";
import { centsToDisplay, type RateCode, type RateHistoryPoint } from "@ratecoaster/shared";
import { useClientSession } from "@/components/ClientSession";

const API = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8787";

/**
 * Inline SVG step chart rather than a charting library.
 *
 * Because observations are only written when a price actually changes, this
 * series already IS a step function — no smoothing, no downsampling, and no
 * 90KB dependency to draw a dozen points.
 */
function PriceHistoryChart({
  points,
}: {
  points: Array<{ observedAt: string; nightlyCents: number }>;
}) {
  if (points.length < 2) return null;
  const w = 720;
  const h = 200;
  const pad = 26;
  const values = points.map((p) => p.nightlyCents);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const start = Date.parse(points[0]!.observedAt);
  const duration = Date.parse(points.at(-1)!.observedAt) - start || 1;
  const x = (i: number) =>
    pad + ((Date.parse(points[i]!.observedAt) - start) / duration) * (w - pad * 2);
  const y = (v: number) => h - pad - ((v - min) / span) * (h - pad * 2);

  let d = `M ${x(0)} ${y(values[0]!)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${x(i)} ${y(values[i - 1]!)} L ${x(i)} ${y(values[i]!)}`;
  }
  const area = `${d} L ${x(points.length - 1)} ${h - pad} L ${x(0)} ${h - pad} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} role="img" aria-label="Price history">
      <path d={area} fill="#e8ecff" />
      <path d={d} fill="none" stroke="#3355ee" strokeWidth="3" strokeLinejoin="round" />
      {points.map((p, i) => (
        <circle key={p.observedAt} cx={x(i)} cy={y(p.nightlyCents)} r="4" fill="#3355ee">
          <title>{p.observedAt.slice(0, 10) + " · " + centsToDisplay(p.nightlyCents)}</title>
        </circle>
      ))}
      <text x={pad} y={16} fontSize="12" fill="#7d76a3">
        {centsToDisplay(max)}
      </text>
      <text x={pad} y={h - 6} fontSize="12" fill="#7d76a3">
        {centsToDisplay(min)}
      </text>
    </svg>
  );
}

export function HotelPriceHistory({
  slug,
  stayDate,
  rateCode,
  roomTypeId,
  range,
  returnTo,
}: {
  slug: string;
  stayDate?: string;
  rateCode: RateCode;
  roomTypeId?: string;
  range: number;
  returnTo: string;
}) {
  const { loaded, signedIn } = useClientSession();
  const [points, setPoints] = useState<RateHistoryPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loaded || !signedIn || !stayDate || !roomTypeId) return;
    let active = true;
    const qs = new URLSearchParams({
      stayDate,
      rateCode,
      roomTypeId,
    });
    fetch(`${API}/v1/rates/${encodeURIComponent(slug)}/history?${qs}`, {
      credentials: "include",
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("unavailable");
        return (await res.json()) as RateHistoryPoint[];
      })
      .then((data) => {
        if (active) {
          setPoints(data);
          setError(null);
        }
      })
      .catch(() => {
        if (active) setError("Could not load price history right now.");
      });
    return () => {
      active = false;
    };
  }, [loaded, signedIn, slug, stayDate, rateCode, roomTypeId]);

  if (!stayDate || !roomTypeId) return null;

  if (!loaded) {
    return <p className="tiny muted">Loading price history…</p>;
  }

  if (!signedIn) {
    return (
      <div className="notice" style={{ marginTop: 14 }}>
        <b>Full price history requires a free account.</b> Sign in to view the step-chart history of
        every recorded price change for this night.{" "}
        <a
          href={`/join?next=${encodeURIComponent(returnTo)}`}
          style={{ fontWeight: 700, textDecoration: "underline" }}
        >
          Sign in free →
        </a>
      </div>
    );
  }

  if (error) {
    return <p className="tiny muted">{error}</p>;
  }

  if (points === null) {
    return <p className="tiny muted">Loading price history…</p>;
  }

  const cutoff = Date.now() - range * 86_400_000;
  const recent = points.filter(
    (point) => point.available && Date.parse(point.observedAt) >= cutoff
  );

  if (recent.length < 2) {
    return (
      <p className="tiny muted">
        Fewer than two available readings for this room and night in the last {range} days.
      </p>
    );
  }

  return (
    <>
      <PriceHistoryChart points={recent} />
      <small>
        {recent.length} available observations from {recent[0]!.observedAt.slice(0, 10)} through{" "}
        {recent.at(-1)!.observedAt.slice(0, 10)}. Only changes are recorded.
      </small>
    </>
  );
}
