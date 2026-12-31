/**
 * Pricing a party that is not two adults.
 *
 * Orlando rates are collected for two adults only. Crawling every occupancy
 * would multiply the load on Universal's booking engine to learn something it
 * applies as a flat rule: children add nothing, one adult pays the same as two,
 * and each adult past the second adds a fixed nightly charge set per hotel.
 *
 * Read from Universal's own rate pages on 2026-12-31 by comparing the same rooms
 * at two, three and four adults, in February and again in August 2027 at two of
 * the hotels. A few of the largest suites charge nothing extra, so for those the
 * figure is slightly high, which is the safe direction to be wrong.
 */
export const INCLUDED_ADULTS_PER_ROOM = 2;

const EXTRA_ADULT_NIGHTLY_CENTS: Record<string, number> = {
  "portofino-bay": 5_500,
  "hard-rock-hotel": 5_500,
  "royal-pacific": 5_500,
  "helios-grand": 2_500,
  "sapphire-falls": 2_500,
  "stella-nova": 2_000,
  "terra-luna": 2_000,
  "aventura": 2_000,
  "cabana-bay": 2_000,
  "endless-summer-dockside": 1_500,
  "endless-summer-surfside": 1_500,
};

export interface PartyRooms {
  adults: number;
  children: number;
  rooms: number;
}

/** Nightly extra-adult charge for the whole party, before tax. Null if unknown. */
export function extraAdultNightlyCents(propertySlug: string, party: PartyRooms): number | null {
  const extraAdults = Math.max(0, party.adults - INCLUDED_ADULTS_PER_ROOM * party.rooms);
  if (extraAdults === 0) return 0;
  const each = EXTRA_ADULT_NIGHTLY_CENTS[propertySlug];
  return each === undefined ? null : each * extraAdults;
}

/** The fullest room once the party is spread evenly. */
export function guestsPerRoom(party: PartyRooms): number {
  return Math.ceil((party.adults + party.children) / party.rooms);
}

/**
 * Whether a room can hold that many guests.
 *
 * Universal states a capacity for each room and we store it. Rooms last read
 * before that was collected fall back to what their names imply.
 */
export function roomFitsGuests(
  room: { name: string | null; maxOccupancy: number | null },
  guests: number
): boolean {
  if (room.maxOccupancy !== null) return guests <= room.maxOccupancy;
  const name = room.name ?? "";
  if (/\bsuite\b|\bste\b/i.test(name)) return guests <= 6;
  if (/\bking\b/i.test(name)) return guests <= 3;
  return guests <= 4;
}

/**
 * Rooms fitted out for a mobility or hearing need. They often match the price of
 * the standard room, so sorting by price alone was offering them to everyone.
 */
export function isAccessibleRoom(name: string | null): boolean {
  return /\baccessible\b|\bADA\b|roll-in/i.test(name ?? "");
}
