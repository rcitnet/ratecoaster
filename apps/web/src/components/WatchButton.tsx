"use client";

import { realDate } from "@/lib/planning";
import { addIsoDays } from "@/lib/trip-form";
import { activeTrip } from "./TripTools";
import { useEffect, useState } from "react";
import { useClientSession } from "./ClientSession";

const API = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8787";

/**
 * "Watch these dates" — the control behind the site's rate-drop promise.
 *
 * Deliberately a small form rather than a one-click toggle. A watch without
 * dates cannot be priced, and a watch the user did not mean to create becomes
 * an email they did not want, which is the fastest route to the spam folder.
 */
export function WatchButton({
  propertyId,
  propertyName,
  destination,
  rateCode,
  signedIn: signedInProp,
  returnTo, initial,
}: {
  propertyId: string;
  propertyName: string;
  destination: string;
  rateCode: string;
  signedIn?: boolean;
  returnTo: string;
  initial: { defaultNight?: string; checkIn?: string; checkOut?: string; adults?: string; children?: string; rooms?: string;
    roomTypeId?: string; roomTypes: { id: string; name: string }[]; today: string };
}) {
  const session = useClientSession();
  const signedIn = signedInProp ?? session.signedIn;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const requested = initial.checkIn ?? initial.defaultNight;
  const start = requested && requested >= initial.today ? requested : initial.today;
  const [checkIn, setCheckIn] = useState(start);
  const [checkOut, setCheckOut] = useState(realDate(initial.checkOut) && initial.checkOut > start ? initial.checkOut : addIsoDays(start, 1));
  const [roomTypeId, setRoomTypeId] = useState(initial.roomTypeId ?? "");
  const [booked, setBooked] = useState("");
  const [adults, setAdults] = useState(Number(initial.adults ?? 2));
  const [children, setChildren] = useState(Number(initial.children ?? 0));
  const [rooms, setRooms] = useState(Number(initial.rooms ?? 1));

  useEffect(() => {
    const trip = activeTrip();
    if (!trip || destination !== "universal-orlando" || initial.adults) return;
    setAdults(Number(trip.params.get("adults") ?? 2));
    setChildren(Number(trip.params.get("children") ?? 0));
    setRooms(Number(trip.params.get("rooms") ?? 1));
    if (!initial.checkOut && trip.start >= initial.today) {
      const date = initial.checkIn && initial.checkIn >= initial.today ? initial.checkIn : trip.start;
      setCheckIn(date);
      setCheckOut(addIsoDays(date,(Date.parse(trip.end)-Date.parse(trip.start))/86400000));
    }
  }, [destination, initial]);
  if (!signedIn) {
    return (
      <a href={`/join?next=${encodeURIComponent(returnTo)}`} className="btn btn-ghost btn-sm">
        Watch these dates — free
      </a>
    );
  }

  async function create() {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`${API}/v1/watches`, {
        method: "POST",
        credentials: "include",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          thresholdCents: null,
          bookedNightlyCents: booked ? Math.round(Number(booked)*100) : null,
          channels: ["email"],
          target: {
            propertyId,
            destination,
            rateCode,
            checkIn,
            checkOut,
            adults, children, rooms, roomTypeId: roomTypeId || undefined,
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error?.message ?? `Couldn't save that (${res.status})`);
      }
      setMsg({ ok: true, text: "Watching. We'll email you if it drops." });
      setOpen(false);
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ marginTop: 12 }}>
      {!open ? (
        <button className="btn btn-ghost btn-sm" onClick={() => setOpen(true)}>
          Watch these dates
        </button>
      ) : (
        <form className="card" style={{ padding: 16, maxWidth: 540 }} onSubmit={(e) => { e.preventDefault(); void create(); }}>
          <div className="tiny muted" style={{ fontWeight: 700, marginBottom: 8 }}>
            EMAIL ME IF {propertyName.toUpperCase()} DROPS
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <label style={{ flex: 1, minWidth: 140 }}>
              <div className="tiny muted">Check in</div>
              <input
                type="date"
                className="field"
                required min={initial.today} value={checkIn}
                onChange={(e) => setCheckIn(e.target.value)}
              />
            </label>
            <label style={{ flex: 1, minWidth: 140 }}>
              <div className="tiny muted">Check out</div>
              <input
                type="date"
                className="field"
                required min={checkIn ? addIsoDays(checkIn,1) : initial.today} value={checkOut}
                onChange={(e) => setCheckOut(e.target.value)}
              />
            </label>
          </div>
          <div className="rc-fields">
            <label>Adults<input className="field" type="number" required min={1} max={8} value={adults} onChange={(e) => setAdults(+e.target.value)}/></label>
            <label>Children<input className="field" type="number" required min={0} max={8} value={children} onChange={(e) => setChildren(+e.target.value)}/></label>
            <label>Rooms<input className="field" type="number" required min={1} max={Math.min(4,adults)} value={rooms} onChange={(e) => setRooms(+e.target.value)}/></label>
          </div>
          <label>Room type
            <select className="field" value={roomTypeId} required={Boolean(booked)} onChange={(e) => setRoomTypeId(e.target.value)}>
              <option value="">{booked ? "Select your booked room" : "Any room that fits the whole stay"}</option>
              {initial.roomTypes.map((room) => <option key={room.id} value={room.id}>{room.name}</option>)}
            </select>
          </label>
          <label>Already booked? Average $ per room per night, before tax
            <input className="field" type="number" step="0.01" min="0.01" max="10000" placeholder="Optional" disabled={!initial.roomTypes.length} value={booked} onChange={(e) => setBooked(e.target.value)} />
          </label>
          <p className="tiny">{initial.roomTypes.length ? "Match your booked room and check cancellation terms before rebooking." : "Booking comparisons need a tracked room type. You can still watch for rate drops."}</p>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <button className="btn btn-primary btn-sm" type="submit" disabled={busy}>
              {busy ? "Saving…" : "Watch it"}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
          <p className="tiny muted" style={{ margin: "10px 0 0" }}>
            At most one email per day per trip, and only when the price actually falls.
          </p>
        </form>
      )}

      {msg ? (
        <p className="tiny" style={{ marginTop: 8, color: msg.ok ? "#077368" : "#b03514" }}>
          {msg.text}
        </p>
      ) : null}
    </div>
  );
}
