import type { TripQuote } from "@ratecoaster/shared";
import { addIsoDays } from "./trip-form.js";

export function tripLink(
  trip: TripQuote,
  settings: { firstParkOffset: number; parkDays?: number; flex: number },
  start = trip.checkIn,
) {
  const query = new URLSearchParams({
    checkIn: start,
    checkOut: addIsoDays(start, trip.nights),
    rooms: String(trip.rooms),
    adults: String(trip.adults),
    children: String(trip.children),
    passMode: trip.rateCode === "APH" ? (trip.passIncludesEpic ? "aph-epic" : "aph-2p") : "standard",
    firstParkOffset: String(settings.firstParkOffset),
    flex: String(settings.flex),
  });
  if (trip.origin) query.set("origin", trip.origin);
  if (settings.parkDays) query.set("parkDays", String(settings.parkDays));
  return "/plan?" + query;
}

export function hotelLink(trip: TripQuote, hotel: NonNullable<TripQuote["hotel"]>) {
  const q = new URLSearchParams({
    stayDate: trip.checkIn,
    checkOut: trip.checkOut,
    rateCode: trip.rateCode,
    adults: String(trip.adults),
    children: String(trip.children),
    rooms: String(trip.rooms),
  });
  if (hotel.roomTypeId) q.set("roomTypeId", hotel.roomTypeId);
  return "/hotels/" + hotel.propertySlug + "?" + q;
}

export function expressOptions(trip: TripQuote, dates: string[], prices: Record<string, number>) {
  const hotels = [trip.hotel, ...trip.hotelAlternatives].filter((h) => h !== null);
  const basic = hotels.find((h) => !h.includesExpressPass);
  const premium = hotels.find((h) => h.includesExpressPass);
  const passes = (days: string[]) =>
    days.every((d) => prices[d] != null)
      ? days.reduce((sum, d) => sum + prices[d]!, 0) * (trip.adults + trip.children)
      : null;
  const options: { label: string; hotel: string; cost: number | null }[] = [];
  const cost = passes(dates);
  if (basic)
    options.push({
      label: "Buy Express separately",
      hotel: basic.propertyName,
      cost: cost === null ? null : basic.subtotalCents + cost,
    });
  if (premium)
    options.push({
      label: "Included for the whole stay",
      hotel: premium.propertyName,
      cost: premium.subtotalCents,
    });
  const splits = (trip.splitStays ?? [])
    .flatMap(({ first, second, move }) => {
      const extra = passes(dates.filter((day) => (first.includesExpressPass ? day > move : day < move)));
      return extra === null
        ? []
        : [
            {
              label: "Split stay · move " + move,
              hotel: first.propertyName + " → " + second.propertyName,
              cost: first.subtotalCents + second.subtotalCents + extra,
            },
          ];
    })
    .sort((a, b) => a.cost - b.cost);
  if (splits[0]) options.push(splits[0]);
  return { options: options.sort((a, b) => (a.cost ?? Infinity) - (b.cost ?? Infinity)), basic };
}

export function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return Math.round(
    (sorted[Math.floor((sorted.length - 1) / 2)]! + sorted[Math.floor(sorted.length / 2)]!) / 2,
  );
}

export function realDate(value?: string): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
