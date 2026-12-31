import { z } from "zod";
import { Cents, IsoDate, IsoInstant, QueryBoolean } from "./common.js";
import { PropertyTier } from "./hotels.js";
import { IataCode } from "./flights.js";

export const TripRateCode = z.enum(["STANDARD", "APH"]);
export type TripRateCode = z.infer<typeof TripRateCode>;

export const TripQuoteQuery = z.object({
  checkIn: z.string().date(),
  checkOut: z.string().date(),
  flex: z.coerce.number().int().min(0).max(14).optional(),
  parkDays: z.coerce.number().int().min(1).max(31).optional(),
  firstParkOffset: z.coerce.number().int().min(0).max(30).optional(),
  /** Omit when the party is driving. */
  origin: IataCode.optional(),
  rooms: z.coerce.number().int().min(1).max(4).default(1),
  adults: z.coerce.number().int().min(1).max(8).default(2),
  children: z.coerce.number().int().min(0).max(8).default(0),
  rateCode: TripRateCode.default("STANDARD"),
  /**
   * True when the Pass Member holds one of the 3-Park or 4-Park passes that
   * include Universal Epic Universe (valid for Epic visits from 2027-01-04).
   */
  passIncludesEpic: QueryBoolean.default(false),
});
export type TripQuoteQuery = z.infer<typeof TripQuoteQuery>;

export const TripHotelOption = z.object({
  propertySlug: z.string(),
  propertyName: z.string(),
  tier: PropertyTier,
  roomTypeName: z.string().nullable(),
  roomTypeId: z.string().nullable().optional(),
  taxIncluded: z.boolean().optional(),
  oldestCheck: IsoInstant.optional(),
  includesExpressPass: z.boolean(),
  nights: z.number().int().positive(),
  rooms: z.number().int().positive(),
  averageNightlyCents: Cents,
  subtotalCents: Cents,
});
export type TripHotelOption = z.infer<typeof TripHotelOption>;

export const TripTicketRecommendation = z.object({
  productSlug: z.string(),
  productName: z.string(),
  ticketDays: z.number().int().positive(),
  parkCount: z.number().int().positive().nullable(),
  startDate: IsoDate,
  adultUnitCents: Cents.nullable(),
  childUnitCents: Cents.nullable(),
  subtotalCents: Cents,
  exactDurationMatch: z.boolean(),
  uncoveredTripDays: z.number().int().nonnegative(),
});
export type TripTicketRecommendation = z.infer<typeof TripTicketRecommendation>;

export const TripFlightEstimate = z.object({
  origin: IataCode,
  destination: IataCode,
  departDate: IsoDate,
  returnDate: IsoDate,
  /** Cached Aviasales fare for one traveler. */
  perPassengerCents: Cents,
  /** The same per-person fare multiplied by every traveler in the party. */
  subtotalCents: Cents,
  currency: z.string().length(3),
  airline: z.string().nullable(),
  transfers: z.number().int().nonnegative().nullable(),
  observedAt: z.string().datetime(),
  /** How closely the cached source data matches the requested itinerary. */
  basis: z.enum(["exact-date", "nearby-date", "route-baseline"]),
  /** Source travel date for exact/nearby estimates; null for a route baseline. */
  estimateDepartDate: IsoDate.nullable(),
  /** Absolute distance from the requested date for a nearby estimate. */
  dateDifferenceDays: z.number().int().nonnegative().nullable(),
  /** The source's short-lived cache expired, although our observation is recent. */
  upstreamExpired: z.boolean(),
  bookingUrl: z.string().url().nullable(),
});
export type TripFlightEstimate = z.infer<typeof TripFlightEstimate>;

export const TripQuote = z.object({
  checkIn: IsoDate,
  checkOut: IsoDate,
  nights: z.number().int().positive(),
  tripDays: z.number().int().positive(),
  rooms: z.number().int().positive(),
  adults: z.number().int().positive(),
  children: z.number().int().nonnegative(),
  origin: IataCode.nullable(),
  rateCode: TripRateCode,
  passIncludesEpic: z.boolean().default(false),
  /** True when admission for the visit is fully covered by an Epic-inclusive Annual Pass. */
  ticketCoveredByPass: z.boolean().default(false),
  hotel: TripHotelOption.nullable(),
  hotelAlternatives: z.array(TripHotelOption),
  splitStays: z.array(z.object({ first: TripHotelOption, second: TripHotelOption, move: IsoDate })).optional(),
  nearby: z.array(z.object({
    checkIn: IsoDate, checkOut: IsoDate, hotel: z.string(), total: Cents,
    airfare: z.string().nullable(), ticket: z.string().nullable(),
  })).optional(),
  ticket: TripTicketRecommendation.nullable(),
  flight: TripFlightEstimate.nullable(),
  /** Null whenever any requested component is unavailable. */
  combinedTotalCents: Cents.nullable(),
  assumptions: z.array(z.string()),
});
export type TripQuote = z.infer<typeof TripQuote>;
/** 2-Park and Volcano Bay-only passes still require separate admission for Epic Universe (and all passes do before 2027-01-04). */
export const APH_EPIC_TICKET_SLUG = "uor-1-day-epic-universe";
