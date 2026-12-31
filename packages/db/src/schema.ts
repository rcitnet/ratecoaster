import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { CrowdCalendarDay, Park } from "@ratecoaster/shared";

/** Permanent park/date estimates. No catalogue FK: retiring a listing must not erase history. */
export const crowdDailyHistory = pgTable("crowd_daily_history", {
  parkSlug: text("park_slug").notNull(),
  date: date("date").notNull(),
  park: jsonb("park").$type<Park>().notNull(),
  estimate: jsonb("estimate").$type<CrowdCalendarDay>().notNull(),
  sources: jsonb("sources").$type<Record<string, { value: number; available?: boolean; observedAt: string }>>().notNull(),
  modelVersion: text("model_version").notNull(),
  reconstructed: boolean("reconstructed").notNull().default(false),
  capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  finalizedAt: timestamp("finalized_at", { withTimezone: true }),
}, (t) => [
  uniqueIndex("crowd_daily_history_park_date_uq").on(t.parkSlug, t.date),
  check("crowd_daily_history_has_signal", sql`jsonb_array_length(${t.estimate}->'signals') > 0`),
]);

export type CrowdArchiveIssue = { kind: "missing-data" | "stale-signals" | "archive-late"; message: string; dates?: string[] };
export const crowdArchiveHealth = pgTable("crowd_archive_health", {
  parkSlug: text("park_slug").primaryKey(),
  parkName: text("park_name").notNull(),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
  issues: jsonb("issues").$type<CrowdArchiveIssue[]>().notNull(),
});

/* ------------------------------------------------------------------ *
 * Enums
 * ------------------------------------------------------------------ */

export const destinationEnum = pgEnum("destination", [
  "universal-orlando",
  "universal-hollywood",
  "universal-kids-frisco",
]);

export const rateCodeEnum = pgEnum("rate_code", [
  "STANDARD",
  "APH",
  "FLR",
  "CAR",
  "TXR",
  "AAA",
  "AARP",
  "GOV",
  "MIL",
]);

/**
 * Where a price came from — the pivot from scraping to affiliate feeds.
 *
 *   observed  — read directly from a booking/storefront engine (the original
 *               scraper). Authoritative; not estimated.
 *   affiliate — sourced from a commercial feed (Undercover Tourist, an OTA API).
 *               Authoritative for what it covers; carries a `merchant`.
 *   derived   — reconstructed, e.g. an APH rate computed by applying a sampled
 *               passholder discount to an affiliate public rate. Always
 *               `is_estimated = true`.
 *
 * Provenance is a column rather than a separate table because
 * `rate_observations` / `rate_current` don't otherwise care where a number came
 * from — the write-on-change rule and the read paths are identical regardless.
 */
export const rateSourceEnum = pgEnum("rate_source", ["observed", "affiliate", "derived"]);

export const propertyTierEnum = pgEnum("property_tier", [
  "premier",
  "preferred",
  "universal-classic",
  "prime-value",
  "value",
  "on-site",
  "partner",
]);

export const attractionStatusEnum = pgEnum("attraction_status", [
  "operating",
  "down",
  "closed",
  "refurbishment",
  "unknown",
]);

export const flightSourceEnum = pgEnum("flight_source", ["travelpayouts", "manual"]);

export const socialPlatformEnum = pgEnum("social_platform", ["threads", "bluesky", "x", "facebook", "instagram"]);
export const socialDeliveryStatusEnum = pgEnum("social_delivery_status", [
  "pending",
  "claimed",
  "published",
  "failed",
  "cancelled",
]);

/**
 * Cached round-trip fares, keyed by origin.
 *
 * The extra dimension versus hotel rates is `origin`, and it is what stops this
 * table from being precomputable for everyone: 365 dates x N trip lengths x
 * *every US airport* is not a table, it is a denial-of-service against
 * ourselves. So the collector fills a fixed list of high-traffic origins.
 *
 * `priceCents` is per passenger. Party-size multiplication happens exactly once,
 * in trip-cost.ts.
 */
export const flightQuoteObservations = pgTable(
  "flight_quote_observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    origin: text("origin").notNull(),
    destination: text("destination").notNull(),
    departDate: date("depart_date").notNull(),
    tripLengthDays: smallint("trip_length_days").notNull(),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    airline: text("airline"),
    transfers: smallint("transfers"),
    source: flightSourceEnum("source").notNull().default("travelpayouts"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("flight_obs_series_idx").on(
      t.origin,
      t.destination,
      t.departDate,
      t.tripLengthDays,
      t.observedAt
    ),
    index("flight_obs_recent_idx").on(t.observedAt),
  ]
);

export const flightQuoteCurrent = pgTable(
  "flight_quote_current",
  {
    origin: text("origin").notNull(),
    destination: text("destination").notNull(),
    departDate: date("depart_date").notNull(),
    tripLengthDays: smallint("trip_length_days").notNull(),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    airline: text("airline"),
    transfers: smallint("transfers"),
    /**
     * When the upstream cache says the fare stops being meaningful.
     *
     * Hotel rates have no equivalent — a nightly rate is true until it changes.
     * A cached fare is a snapshot of something that moved on, so this column is
     * what lets the UI stop presenting a stale number as a current one.
     */
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    historicalLowCents: integer("historical_low_cents"),
    previousCents: integer("previous_cents"),
    source: flightSourceEnum("source").notNull().default("travelpayouts"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("flight_current_key_uq").on(
      t.origin,
      t.destination,
      t.departDate,
      t.tripLengthDays
    ),
    index("flight_current_lookup_idx").on(
      t.origin,
      t.destination,
      t.tripLengthDays,
      t.departDate
    ),
  ]
);

export const attractionKindEnum = pgEnum("attraction_kind", [
  "ride",
  "show",
  "meet-and-greet",
  "other",
]);

export const ticketKindEnum = pgEnum("ticket_kind", [
  "single-park-1-day",
  "park-to-park-1-day",
  "single-park-multi-day",
  "park-to-park-multi-day",
  "seasonal-pass",
  "annual-pass",
  "express-pass",
  "early-park-admission",
  "add-on",
]);

export const guestCategoryEnum = pgEnum("guest_category", ["adult", "child", "senior", "all-ages"]);
export const expressTierEnum = pgEnum("express_tier", ["standard", "unlimited"]);
export const alertChannelEnum = pgEnum("alert_channel", ["email", "web-push", "expo-push"]);
export const platformEnum = pgEnum("platform", ["ios", "android", "web"]);
export const runStatusEnum = pgEnum("run_status", ["running", "ok", "partial", "failed"]);

/* ------------------------------------------------------------------ *
 * Properties & rooms
 * ------------------------------------------------------------------ */

export const properties = pgTable(
  "properties",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    destination: destinationEnum("destination").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    tier: propertyTierEnum("tier").notNull(),
    operator: text("operator").notNull(),
    onSite: boolean("on_site").notNull().default(true),
    includesExpressPass: boolean("includes_express_pass").notNull().default(false),
    earlyParkAdmission: boolean("early_park_admission").notNull().default(false),
    roomCount: integer("room_count"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    /**
     * Per-property collector configuration: which adapter to use and the
     * operator-specific identifiers it needs (hotel code, brand code, booking
     * host). Kept as JSON so adding another booking provider is a seed change,
     * not a migration.
     */
    collectorConfig: jsonb("collector_config").$type<Record<string, unknown>>(),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("properties_slug_uq").on(t.slug), index("properties_dest_idx").on(t.destination)]
);

export const roomTypes = pgTable(
  "room_types",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    externalCode: text("external_code").notNull(),
    name: text("name").notNull(),
    maxOccupancy: smallint("max_occupancy"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("room_types_prop_code_uq").on(t.propertyId, t.externalCode)]
);

/* ------------------------------------------------------------------ *
 * Hotel rates
 * ------------------------------------------------------------------ */

/**
 * Append-only price history.
 *
 * The collector writes here ONLY when the observed price differs from the value
 * currently in `rate_current`. A 365-day x 11-hotel x 4-occupancy crawl running
 * every few hours would otherwise write tens of millions of identical rows a
 * month; writing on change turns that into a few thousand meaningful ones and
 * makes the history charts trivially cheap to query.
 *
 * `observedAt` is the moment we saw the price. Combined with the change-only
 * write rule, a row means "the price became X at time T and stayed there until
 * the next row", which is exactly the shape a step chart wants.
 */
export const rateObservations = pgTable(
  "rate_observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    roomTypeId: uuid("room_type_id").references(() => roomTypes.id, { onDelete: "set null" }),
    rateCode: rateCodeEnum("rate_code").notNull(),
    stayDate: date("stay_date").notNull(),
    nights: smallint("nights").notNull().default(1),
    adults: smallint("adults").notNull().default(2),
    children: smallint("children").notNull().default(0),
    nightlyCents: integer("nightly_cents").notNull(),
    totalCents: integer("total_cents"),
    currency: text("currency").notNull().default("USD"),
    available: boolean("available").notNull().default(true),
    source: rateSourceEnum("source").notNull().default("observed"),
    isEstimated: boolean("is_estimated").notNull().default(false),
    /** Feed/OTA the price came from (e.g. "expedia", "undercover-tourist"). Null for observed. */
    merchant: text("merchant"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // Drives the price-history chart for one property/date/code.
    index("rate_obs_series_idx").on(
      t.propertyId,
      t.stayDate,
      t.rateCode,
      t.roomTypeId,
      t.observedAt
    ),
    // Drives "what changed in the last hour" for the alert dispatcher.
    index("rate_obs_recent_idx").on(t.observedAt),
    index("rate_obs_date_idx").on(t.stayDate, t.rateCode),
  ]
);

/**
 * The current price for every tracked combination. One row per query key,
 * updated in place. This is what nearly every read hits, so it stays narrow and
 * fully indexed while the history table absorbs the writes.
 */
export const rateCurrent = pgTable(
  "rate_current",
  {
    propertyId: uuid("property_id")
      .notNull()
      .references(() => properties.id, { onDelete: "cascade" }),
    roomTypeId: uuid("room_type_id").references(() => roomTypes.id, { onDelete: "cascade" }),
    rateCode: rateCodeEnum("rate_code").notNull(),
    stayDate: date("stay_date").notNull(),
    nights: smallint("nights").notNull().default(1),
    adults: smallint("adults").notNull().default(2),
    children: smallint("children").notNull().default(0),
    nightlyCents: integer("nightly_cents").notNull(),
    totalCents: integer("total_cents"),
    currency: text("currency").notNull().default("USD"),
    available: boolean("available").notNull().default(true),
    source: rateSourceEnum("source").notNull().default("observed"),
    isEstimated: boolean("is_estimated").notNull().default(false),
    /** Feed/OTA the price came from (e.g. "expedia", "undercover-tourist"). Null for observed. */
    merchant: text("merchant"),
    /** Lowest nightly rate ever recorded for this key. Powers "all-time low" badges. */
    historicalLowCents: integer("historical_low_cents"),
    /** Previous distinct price, so the UI can show a delta without a second query. */
    previousCents: integer("previous_cents"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("rate_current_key_uq").on(
      t.propertyId,
      t.roomTypeId,
      t.rateCode,
      t.stayDate,
      t.nights,
      t.adults,
      t.children
    ),
    index("rate_current_lookup_idx").on(t.rateCode, t.stayDate, t.nightlyCents),
    index("rate_current_property_idx").on(t.propertyId, t.stayDate),
  ]
);

/* ------------------------------------------------------------------ *
 * Parks, attractions, waits
 * ------------------------------------------------------------------ */

export const parks = pgTable(
  "parks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    destination: destinationEnum("destination").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    timezone: text("timezone").notNull(),
    queueTimesId: integer("queue_times_id"),
    themeParksWikiId: text("themeparks_wiki_id"),
    active: boolean("active").notNull().default(true),
  },
  (t) => [uniqueIndex("parks_slug_uq").on(t.slug), index("parks_dest_idx").on(t.destination)]
);

export const attractions = pgTable(
  "attractions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    parkId: uuid("park_id")
      .notNull()
      .references(() => parks.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    kind: attractionKindEnum("kind").notNull().default("ride"),
    land: text("land"),
    externalId: text("external_id"),
    /** Taxonomy published by Universal Orlando's official attraction catalog. */
    attractionTypes: jsonb("attraction_types")
      .$type<Array<{ key: string; label: string }>>()
      .notNull()
      .default([]),
    interests: jsonb("interests")
      .$type<Array<{ key: string; label: string }>>()
      .notNull()
      .default([]),
    ageGroups: jsonb("age_groups")
      .$type<Array<{ key: string; label: string }>>()
      .notNull()
      .default([]),
    heightRequirements: jsonb("height_requirements")
      .$type<Array<{ key: string; label: string }>>()
      .notNull()
      .default([]),
    accessibility: jsonb("accessibility")
      .$type<Array<{ key: string; label: string }>>()
      .notNull()
      .default([]),
    expressPass: boolean("express_pass"),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    officialUrl: text("official_url"),
    officialImageUrl: text("official_image_url"),
    metadataUpdatedAt: timestamp("metadata_updated_at", { withTimezone: true }),
    active: boolean("active").notNull().default(true),
  },
  (t) => [
    uniqueIndex("attractions_slug_uq").on(t.slug),
    index("attractions_park_idx").on(t.parkId),
    index("attractions_external_idx").on(t.externalId),
  ]
);

/**
 * Raw wait samples. This is the highest-cardinality table in the system —
 * ~250 attractions polled every 5 minutes is ~72k rows/day — so it is subject
 * to a retention policy (see `retention.ts`): raw rows older than 45 days are
 * dropped once they have been folded into `waitRollups`.
 */
export const waitObservations = pgTable(
  "wait_observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attractionId: uuid("attraction_id")
      .notNull()
      .references(() => attractions.id, { onDelete: "cascade" }),
    waitMinutes: smallint("wait_minutes"),
    singleRiderMinutes: smallint("single_rider_minutes"),
    status: attractionStatusEnum("status").notNull().default("unknown"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("wait_obs_attraction_time_idx").on(t.attractionId, t.observedAt),
    index("wait_obs_time_idx").on(t.observedAt),
  ]
);

export const waitCurrent = pgTable(
  "wait_current",
  {
    attractionId: uuid("attraction_id")
      .primaryKey()
      .references(() => attractions.id, { onDelete: "cascade" }),
    waitMinutes: smallint("wait_minutes"),
    singleRiderMinutes: smallint("single_rider_minutes"),
    status: attractionStatusEnum("status").notNull().default("unknown"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

/**
 * Hourly rollups by day-of-week, which is what "typical wait" actually means to
 * a guest: a Saturday at 2pm is nothing like a Tuesday at 2pm.
 */
export const waitRollups = pgTable(
  "wait_rollups",
  {
    attractionId: uuid("attraction_id")
      .notNull()
      .references(() => attractions.id, { onDelete: "cascade" }),
    dayOfWeek: smallint("day_of_week").notNull(),
    hour: smallint("hour").notNull(),
    avgMinutes: doublePrecision("avg_minutes"),
    p50Minutes: smallint("p50_minutes"),
    p90Minutes: smallint("p90_minutes"),
    sampleCount: integer("sample_count").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("wait_rollups_key_uq").on(t.attractionId, t.dayOfWeek, t.hour)]
);

export const parkHours = pgTable(
  "park_hours",
  {
    parkId: uuid("park_id")
      .notNull()
      .references(() => parks.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    opensAt: timestamp("opens_at", { withTimezone: true }),
    closesAt: timestamp("closes_at", { withTimezone: true }),
    earlyEntryAt: timestamp("early_entry_at", { withTimezone: true }),
    kind: text("kind").notNull().default("operating"),
  },
  (t) => [uniqueIndex("park_hours_key_uq").on(t.parkId, t.date, t.kind)]
);

/* ------------------------------------------------------------------ *
 * Tickets & Express Pass
 * ------------------------------------------------------------------ */

export const ticketProducts = pgTable(
  "ticket_products",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    destination: destinationEnum("destination").notNull(),
    slug: text("slug").notNull(),
    name: text("name").notNull(),
    kind: ticketKindEnum("kind").notNull(),
    days: smallint("days"),
    parkCount: smallint("park_count"),
    externalId: text("external_id"),
    collectorConfig: jsonb("collector_config").$type<Record<string, unknown>>(),
    /**
     * Where to send a buyer for this product, as a plain merchant URL.
     *
     * Stored unwrapped on purpose: the affiliate network is applied at render
     * time from `affiliateMerchant`. Storing pre-baked tracking links would weld
     * the network into the data, so changing programmes — or running two for the
     * same product — would become a migration rather than a config change.
     */
    affiliateUrl: text("affiliate_url"),
    affiliateMerchant: text("affiliate_merchant"),
    active: boolean("active").notNull().default(true),
  },
  (t) => [uniqueIndex("ticket_products_slug_uq").on(t.slug)]
);

/**
 * Outbound affiliate clicks, logged first-party.
 *
 * The network reports revenue per creative, and we deep-link everything through
 * a single evergreen creative, so their reporting cannot tell us which of our
 * pages earned the money. Counting clicks ourselves — and stamping a matching
 * `sid` on the outbound link — is what turns "we made $40 this month" into
 * "the Orlando 3-day park-to-park row made $40 this month".
 *
 * Deliberately thin: a slug, a timestamp, and a coarse referrer. No IP, no user
 * agent string, no user id. A click log is not worth building a tracking
 * profile for, and the less it holds the less there is to disclose or leak.
 */
export const outboundClicks = pgTable(
  "outbound_clicks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** Matches the `sid` sent to the network, so the two can be reconciled. */
    sid: text("sid").notNull(),
    merchant: text("merchant").notNull(),
    /** Which of our pages the click came from, path only. */
    fromPath: text("from_path"),
    clickedAt: timestamp("clicked_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("outbound_clicks_sid_idx").on(t.sid, t.clickedAt)]
);

export const ticketPriceObservations = pgTable(
  "ticket_price_observations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    productId: uuid("product_id")
      .notNull()
      .references(() => ticketProducts.id, { onDelete: "cascade" }),
    validDate: date("valid_date"),
    guestCategory: guestCategoryEnum("guest_category").notNull().default("adult"),
    priceCents: integer("price_cents").notNull(),
    totalCents: integer("total_cents"),
    currency: text("currency").notNull().default("USD"),
    available: boolean("available").notNull().default(true),
    source: rateSourceEnum("source").notNull().default("observed"),
    isEstimated: boolean("is_estimated").notNull().default(false),
    /** Affiliate feed the price came from (e.g. "undercover-tourist"). Null for observed. */
    merchant: text("merchant"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("ticket_obs_series_idx").on(t.productId, t.validDate, t.guestCategory, t.observedAt),
    index("ticket_obs_recent_idx").on(t.observedAt),
  ]
);

export const ticketPriceCurrent = pgTable(
  "ticket_price_current",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => ticketProducts.id, { onDelete: "cascade" }),
    validDate: date("valid_date"),
    guestCategory: guestCategoryEnum("guest_category").notNull().default("adult"),
    priceCents: integer("price_cents").notNull(),
    totalCents: integer("total_cents"),
    previousCents: integer("previous_cents"),
    available: boolean("available").notNull().default(true),
    source: rateSourceEnum("source").notNull().default("observed"),
    isEstimated: boolean("is_estimated").notNull().default(false),
    /** Affiliate feed the price came from (e.g. "undercover-tourist"). Null for observed. */
    merchant: text("merchant"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("ticket_current_key_uq").on(t.productId, t.validDate, t.guestCategory)]
);

export const expressPassPrices = pgTable(
  "express_pass_prices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    destination: destinationEnum("destination").notNull(),
    parkId: uuid("park_id").references(() => parks.id, { onDelete: "set null" }),
    validDate: date("valid_date").notNull(),
    tier: expressTierEnum("tier").notNull().default("standard"),
    priceCents: integer("price_cents").notNull(),
    currency: text("currency").notNull().default("USD"),
    available: boolean("available").notNull().default(true),
    source: rateSourceEnum("source").notNull().default("observed"),
    isEstimated: boolean("is_estimated").notNull().default(false),
    /** Feed the price came from, when not first-party. Null for observed. */
    merchant: text("merchant"),
    observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("express_series_idx").on(t.destination, t.validDate, t.tier, t.observedAt),
    index("express_recent_idx").on(t.observedAt),
  ]
);

/* ------------------------------------------------------------------ *
 * Users, watches, notifications
 * ------------------------------------------------------------------ */

export const tierEnum = pgEnum("tier", ["anonymous", "free", "pro", "admin"]);

/** What a saved watch is tracking. */
export const watchKindEnum = pgEnum("watch_kind", ["hotel", "ticket", "express"]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email"),
    emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
    displayName: text("display_name"),
    /**
     * Stored on the user rather than derived from a subscriptions join, so an
     * auth check is one indexed read. When billing arrives, the webhook writes
     * here and every gate downstream keeps working unchanged.
     */
    tier: tierEnum("tier").notNull().default("free"),
    /** Anonymous device/browser identity, so watches work before signup. */
    anonymousId: text("anonymous_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("users_email_uq").on(t.email), uniqueIndex("users_anon_uq").on(t.anonymousId)]
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /**
     * SHA-256 of the cookie value, never the value itself. A leaked database
     * dump then yields no usable sessions.
     */
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    userAgent: text("user_agent"),
  },
  (t) => [uniqueIndex("sessions_token_uq").on(t.tokenHash), index("sessions_user_idx").on(t.userId)]
);

export const magicLinkTokens = pgTable(
  "magic_link_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    tokenHash: text("token_hash").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    /** Set the moment it is redeemed, making the link strictly single-use. */
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    redirectTo: text("redirect_to"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("magic_token_uq").on(t.tokenHash),
    index("magic_email_idx").on(t.email, t.createdAt),
  ]
);

export const oauthAccounts = pgTable(
  "oauth_accounts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("oauth_provider_uq").on(t.provider, t.providerAccountId)]
);

export const watches = pgTable(
  "watches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /**
     * What this watch is about.
     *
     * The table started hotel-only, and the columns show it. Rather than a
     * parallel table per product — three dispatchers, three sets of alert
     * plumbing, three ways to get the cooldown subtly wrong — one row shape
     * covers all three and the unused columns stay null.
     *
     * For `ticket` and `express`, `checkIn` is the park date being watched and
     * `checkOut` is the day after. That keeps the existing NOT NULL columns and
     * the checkOut > checkIn rule honest without a nullable migration on a
     * live table.
     */
    kind: watchKindEnum("kind").notNull().default("hotel"),
    propertyId: uuid("property_id").references(() => properties.id, { onDelete: "cascade" }),
    ticketProductId: uuid("ticket_product_id").references(() => ticketProducts.id, {
      onDelete: "cascade",
    }),
    destination: destinationEnum("destination"),
    rateCode: rateCodeEnum("rate_code").notNull().default("APH"),
    checkIn: date("check_in").notNull(),
    checkOut: date("check_out").notNull(),
    adults: smallint("adults").notNull().default(2),
    children: smallint("children").notNull().default(0),
    thresholdCents: integer("threshold_cents"),
    bookedNightlyCents: integer("booked_nightly_cents"),
    rooms: smallint("rooms").notNull().default(1),
    roomTypeId: uuid("room_type_id").references(() => roomTypes.id, { onDelete: "cascade" }),
    channels: jsonb("channels").$type<string[]>().notNull().default(["email"]),
    active: boolean("active").notNull().default(true),
    lastNotifiedAt: timestamp("last_notified_at", { withTimezone: true }),
    lastNotifiedCents: integer("last_notified_cents"),
    /** Silent first observation used as the comparison point for a real drop. */
    baselineCents: integer("baseline_cents"),
    baselineAt: timestamp("baseline_at", { withTimezone: true }),
    /** Short-lived claim preventing overlapping dispatch jobs from double-sending. */
    dispatchClaimedAt: timestamp("dispatch_claimed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("watches_user_idx").on(t.userId),
    // The dispatcher scans active watches by date range after each crawl.
    index("watches_active_idx").on(t.active, t.checkIn),
  ]
);

export const pushRegistrations = pgTable(
  "push_registrations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channel: alertChannelEnum("channel").notNull(),
    token: text("token").notNull(),
    platform: platformEnum("platform").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("push_token_uq").on(t.token)]
);

export const alertEvents = pgTable(
  "alert_events",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    watchId: uuid("watch_id")
      .notNull()
      .references(() => watches.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    previousCents: integer("previous_cents"),
    currentCents: integer("current_cents").notNull(),
    message: text("message").notNull(),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("alert_events_watch_idx").on(t.watchId, t.sentAt)]
);

/* ------------------------------------------------------------------ *
 * Social publishing
 * ------------------------------------------------------------------ */

/**
 * Safe-by-default switches for the brand accounts.
 *
 * X is intentionally always human-approved. For the automatic platforms, turning
 * off dry-run permits the scheduled publisher to send queued posts using the
 * official APIs. Credentials remain in the server environment, never here.
 */
export const socialSettings = pgTable("social_settings", {
  platform: socialPlatformEnum("platform").primaryKey(),
  enabled: boolean("enabled").notNull().default(false),
  dryRun: boolean("dry_run").notNull().default(true),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** One editorial item, shared by every destination platform. */
export const socialPosts = pgTable(
  "social_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    kind: text("kind").notNull(),
    /** Stable source/time-window key. Prevents cron retries creating duplicates. */
    fingerprint: text("fingerprint").notNull(),
    body: text("body").notNull(),
    url: text("url"),
    sourceObservedAt: timestamp("source_observed_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("social_posts_fingerprint_uq").on(t.fingerprint),
    index("social_posts_created_idx").on(t.createdAt),
  ]
);

/** Platform-specific delivery state for one editorial item. */
export const socialDeliveries = pgTable(
  "social_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    postId: uuid("post_id")
      .notNull()
      .references(() => socialPosts.id, { onDelete: "cascade" }),
    platform: socialPlatformEnum("platform").notNull(),
    status: socialDeliveryStatusEnum("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    claimedAt: timestamp("claimed_at", { withTimezone: true }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    externalPostId: text("external_post_id"),
    externalUrl: text("external_url"),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("social_delivery_post_platform_uq").on(t.postId, t.platform),
    index("social_delivery_status_idx").on(t.platform, t.status, t.createdAt),
  ]
);

/* ------------------------------------------------------------------ *
 * Collector observability
 * ------------------------------------------------------------------ */

/**
 * Every collector run is recorded. When a booking engine silently changes its
 * response shape — which it will — the symptom is a run that reports 0 parsed
 * rows rather than an exception. Tracking counts per run is what turns that
 * from "the site quietly went stale for a week" into an alert.
 */
export const collectorRuns = pgTable(
  "collector_runs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    collector: text("collector").notNull(),
    status: runStatusEnum("status").notNull().default("running"),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    requestCount: integer("request_count").notNull().default(0),
    parsedCount: integer("parsed_count").notNull().default(0),
    writtenCount: integer("written_count").notNull().default(0),
    errorCount: integer("error_count").notNull().default(0),
    notes: jsonb("notes").$type<Record<string, unknown>>(),
  },
  (t) => [index("collector_runs_idx").on(t.collector, t.startedAt)]
);

/**
 * Raw upstream payloads, kept briefly. When a parser breaks you need the bytes
 * that broke it; re-requesting is both slow and unkind to the upstream host.
 */
export const rawSnapshots = pgTable(
  "raw_snapshots",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    collector: text("collector").notNull(),
    url: text("url").notNull(),
    requestKey: text("request_key").notNull(),
    statusCode: integer("status_code"),
    body: text("body"),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("raw_snapshots_idx").on(t.collector, t.capturedAt)]
);


/* ------------------------------------------------------------------ *
 * Admin-managed operational state
 * ------------------------------------------------------------------ */

/**
 * Endpoint configurations, moved out of files on disk and into the database.
 *
 * They started as `config/endpoints/*.json`, which was right when only a human
 * with SSH could edit them. Once the admin UI can write them, files become the
 * wrong home: a deploy overwrites them, permissions get fiddly, and there is no
 * history of who changed what. These are operational data, not source code.
 *
 * The loader still falls back to the JSON files when no row exists, so an
 * existing file-based setup keeps working untouched.
 */
export const endpointConfigs = pgTable(
  "endpoint_configs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    /** Matches `collectorConfig.adapter` on a property or ticket product. */
    name: text("name").notNull(),
    config: jsonb("config").$type<Record<string, unknown>>().notNull(),
    notes: text("notes"),
    /** Result of the last single-request test, so the UI can show it. */
    lastTestedAt: timestamp("last_tested_at", { withTimezone: true }),
    lastTestOk: boolean("last_test_ok"),
    lastTestMessage: text("last_test_message"),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("endpoint_configs_name_uq").on(t.name)]
);

/**
 * Per-collector operational settings.
 *
 * Dry-run used to be one global environment variable, which meant enabling a
 * verified hotel collector also un-muzzled the unverified ticket one. Per
 * collector, it becomes a safe switch you can flip one source at a time.
 */
export const collectorSettings = pgTable(
  "collector_settings",
  {
    collector: text("collector").primaryKey(),
    enabled: boolean("enabled").notNull().default(true),
    /** True = log intended requests, send nothing. Defaults to safe. */
    dryRun: boolean("dry_run").notNull().default(true),
    /** Overrides the collector's built-in interval when set. */
    intervalMinutes: integer("interval_minutes"),
    updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  }
);

/**
 * Site-wide presentation switches, keyed by string.
 *
 * The homepage hero is the first consumer: an admin picks a layout, the public
 * page reads it, and a deploy is not required to try a different first screen.
 * JSON values keep new knobs from needing a column each time.
 */
export const siteSettings = pgTable("site_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull(),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Every admin action, recorded.
 *
 * This panel controls a scraper and the prices shown to the public. When
 * something goes wrong at 2am — dry-run switched off against an unverified
 * endpoint, a hotel code mistyped — the first question is what changed and who
 * changed it. Without this the answer is unavailable.
 */
export const adminAudit = pgTable(
  "admin_audit",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    email: text("email"),
    action: text("action").notNull(),
    target: text("target"),
    detail: jsonb("detail").$type<Record<string, unknown>>(),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("admin_audit_at_idx").on(t.at)]
);

/** Successful two-adult, one-night checks, including explicit no-offer pages. */
export const hotelRateChecks = pgTable("hotel_rate_checks", {
  propertyId: uuid("property_id").notNull().references(() => properties.id, { onDelete: "cascade" }),
  stayDate: date("stay_date").notNull(),
  rateCode: rateCodeEnum("rate_code").notNull(),
  offered: boolean("offered").notNull(),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [uniqueIndex("hotel_rate_checks_key").on(t.propertyId,t.stayDate,t.rateCode)]);
