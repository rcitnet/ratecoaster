import { parseMoneyToCents } from "@ratecoaster/shared";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import { rateCurrent, hotelRateChecks } from "@ratecoaster/db/schema";
import { dateRange, daysBetween, todayInTimezone } from "../../framework/dates.js";
import { politeFetch } from "../../framework/http.js";
import type { RateReading } from "../../framework/persist.js";
import { upsertRoomType } from "../room-types.js";
import { selectRotatingDates, missingPassholderDates, recoveryDates } from "../schedule.js";
import type { PropertyRow, RateAdapter } from "./types.js";

const IBE_BASE = "https://reservations.universalorlando.com/ibe/details.aspx";
const Y2K = "2000-01-01";

type SupportedRateCode = "STANDARD" | "APH";

const UNIVERSAL_RATE_PLANS: Record<
  SupportedRateCode,
  { engineCode: string; access: string; labels: readonly string[] }
> = {
  STANDARD: { engineCode: "0RACW", access: "", labels: ["Flexible Rate"] },
  // Universal renamed this plan on December 1, 2026 without changing its code.
  APH: {
    engineCode: "3APHW",
    access: "APH",
    labels: ["Annual Pass Member Rate", "Annual Passholder Rate"],
  },
};

export interface UniversalRateOffer {
  roomCode: string;
  roomName: string;
  nightlyCents: number;
  totalCents: number;
  /** From the room's own description; null when Universal does not state it. */
  maxOccupancy: number | null;
  available: true;
}

function decodeHtml(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|quot|apos|lt|gt);/gi, (match, entity: string) => {
    const normalized = entity.toLowerCase();
    if (normalized === "amp") return "&";
    if (normalized === "quot") return '"';
    if (normalized === "apos") return "'";
    if (normalized === "lt") return "<";
    if (normalized === "gt") return ">";
    const codePoint = normalized.startsWith("#x")
      ? Number.parseInt(normalized.slice(2), 16)
      : Number.parseInt(normalized.slice(1), 10);
    return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : match;
  });
}

function attributesOf(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  for (const match of tag.matchAll(/([\w:-]+)\s*=\s*(["'])(.*?)\2/gs)) {
    attributes[match[1]!.toLowerCase()] = decodeHtml(match[3] ?? "");
  }
  return attributes;
}

/** "Maximum occupancy of 4 guests", keyed by the repeater row the room sits in. */
function occupancyByRow(html: string): Map<string, number> {
  const result = new Map<string, number>();
  for (const match of html.matchAll(
    /\bid\s*=\s*["'][^"']*_(ctl\d+)_txDesc["'][^>]*>([\s\S]*?)<\/p>/gi
  )) {
    const guests = match[2]!.match(/maximum occupancy(?: of|:)?\s*(\d{1,2})\b/i);
    if (guests) result.set(match[1]!, Number(guests[1]));
  }
  return result;
}

/** Parse the server-rendered room buttons, which contain the authoritative quote. */
export function parseUniversalRatePage(
  html: string,
  expectedRateCode: SupportedRateCode
): UniversalRateOffer[] {
  const expected = UNIVERSAL_RATE_PLANS[expectedRateCode];
  const offers: UniversalRateOffer[] = [];
  const seen = new Set<string>();
  const occupancy = occupancyByRow(html);

  for (const match of html.matchAll(/<a\b[^>]*\bclass\s*=\s*(["'])[^"']*\bwsViewRateRoom\b[^"']*\1[^>]*>/gi)) {
    const attributes = attributesOf(match[0]);
    if (attributes.ratecode !== expected.engineCode) continue;
    if (!expected.labels.includes(attributes.ratetype ?? "")) continue;
    if (expectedRateCode === "APH" && attributes.access !== "APH") continue;

    const nightlyCents = parseMoneyToCents(attributes.amt ?? null);
    const taxCents = parseMoneyToCents(attributes.tax ?? null) ?? 0;
    const roomCode = attributes.roomcode || attributes.rmid;
    const roomName = attributes.roomtype || attributes.name;
    if (!roomCode || !roomName || nightlyCents === null || nightlyCents <= 0) continue;
    if (seen.has(roomCode)) continue;
    seen.add(roomCode);

    offers.push({
      roomCode,
      roomName,
      nightlyCents,
      totalCents: nightlyCents + taxCents,
      maxOccupancy: occupancy.get(attributes.id?.match(/_(ctl\d+)_/)?.[1] ?? "") ?? null,
      available: true,
    });
  }

  return offers;
}

/**
 * True only when the page itself tells the guest there is nothing to book.
 *
 * Scripts are removed first. Every rate page, sold out or not, carries a
 * JavaScript string table containing "Offer is not available or expired", and
 * matching that made a parser break indistinguishable from a sold-out hotel.
 */
export function isUniversalRateUnavailablePage(html: string): boolean {
  const visible = html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, " ");
  return /(?:currently unavailable|dates are not available|rate (?:is|has become) (?:no longer |not )available|offer is not available|invalid offer)/i.test(
    visible
  );
}

/** Windsurfer's dt1 is an integer day offset from 2000-01-01. */
export function universalDayIndex(stayDate: string): number {
  return daysBetween(Y2K, stayDate);
}

export function buildUniversalRateUrl(
  hotelId: number,
  hotelGroupId: number,
  stayDate: string,
  rateCode: SupportedRateCode,
  adults = 2
): string {
  const plan = UNIVERSAL_RATE_PLANS[rateCode];
  const url = new URL(IBE_BASE);
  url.searchParams.set("access", plan.access);
  url.searchParams.set("rate", plan.engineCode);
  url.searchParams.set("currID", "1");
  url.searchParams.set("hgID", String(hotelGroupId));
  url.searchParams.set("hotelID", String(hotelId));
  url.searchParams.set("lang", "en-us");
  url.searchParams.set("dt1", String(universalDayIndex(stayDate)));
  url.searchParams.set("nights", "1");
  url.searchParams.set("rooms", "1");
  url.searchParams.set("adults", String(adults));
  url.searchParams.set("voucher", "");
  return url.toString();
}

function configOf(property: PropertyRow): { hotelId: number; hotelGroupId: number } | null {
  const cfg = (property.collectorConfig ?? {}) as Record<string, unknown>;
  if (cfg.adapter !== "universal-ibe") return null;
  const hotelId = Number(cfg.hotelId);
  const hotelGroupId = Number(cfg.hotelGroupId);
  if (!Number.isInteger(hotelId) || hotelId <= 0) return null;
  if (!Number.isInteger(hotelGroupId) || hotelGroupId <= 0) return null;
  return { hotelId, hotelGroupId };
}

/** Direct, observed STANDARD and APH rates from Universal's own reservation engine. */
export const universalIbeAdapter: RateAdapter = {
  source: "observed",
  name: "universal-ibe",

  async isReady(_ctx, property) {
    return configOf(property)
      ? { ready: true }
      : { ready: false, reason: "missing Universal hotelId or hotelGroupId" };
  },

  async collect(ctx, property, params, emit) {
    const config = configOf(property);
    if (!config) return;

    // The page labels multi-night quotes as an average. One-night requests are
    // mandatory so every stored stayDate remains an actual nightly price.
    if (params.nights !== 1) {
      throw new Error("Universal IBE collection only supports one-night quotes");
    }

    const allDates = dateRange(todayInTimezone("America/New_York"), params.lookaheadDays);
    const dates = params.passholderRecovery ? [] : selectRotatingDates(
      allDates,
      params.sliceFraction,
      Date.now(),
      params.visitIntervalMinutes
    );
    const readings: RateReading[] = [];

    const known = await ctx.db.select({ date: hotelRateChecks.stayDate }).from(hotelRateChecks)
      .where(and(eq(hotelRateChecks.propertyId, property.id), eq(hotelRateChecks.rateCode,"APH"),
        inArray(hotelRateChecks.stayDate, allDates.slice(0,90)),
        gte(hotelRateChecks.checkedAt,new Date(Date.now()-72*3600000))));
    const checked = known.map((r) => r.date);
    const gaps = params.passholderRecovery
      ? recoveryDates(allDates, checked)
      : missingPassholderDates(allDates, dates, checked);
    ctx.stats.notes[property.slug + ".APH.catchUp"] = gaps;
    const checks: (typeof hotelRateChecks.$inferInsert)[] = [];
    for (const stayDate of [...gaps,...dates]) {
      const plans: SupportedRateCode[] = gaps.includes(stayDate) ? ["APH"] : ["STANDARD", "APH"];
      for (const rateCode of plans) {
        const url = buildUniversalRateUrl(
          config.hotelId,
          config.hotelGroupId,
          stayDate,
          rateCode
        );

        try {
          ctx.stats.requestCount++;
          const response = await politeFetch(url, {
            rpm: 12,
            headers: { accept: "text/html,application/xhtml+xml" },
            requestKey: `universal-ibe:${property.slug}:${stayDate}:${rateCode}`,
          });
          if (response.skipped) continue;

          const offers = parseUniversalRatePage(response.body, rateCode);
          if (offers.length === 0) {
            if (!isUniversalRateUnavailablePage(response.body)) {
              throw new Error("Universal rate page contained no recognizable room offers");
            }
            ctx.stats.notes[`${property.slug}.${rateCode}.unavailable`] =
              ((ctx.stats.notes[`${property.slug}.${rateCode}.unavailable`] as number) ?? 0) + 1;
          }

          const seenRoomTypeIds = new Set<string>();
          for (const offer of offers) {
            const roomTypeId = await upsertRoomType(
              ctx,
              property.id,
              offer.roomCode,
              offer.roomName,
              offer.maxOccupancy
            );
            seenRoomTypeIds.add(roomTypeId);
            readings.push({
              propertyId: property.id,
              roomTypeId,
              rateCode,
              stayDate,
              nights: 1,
              adults: 2,
              children: 0,
              nightlyCents: offer.nightlyCents,
              totalCents: offer.totalCents,
              currency: "USD",
              available: true,
              source: "observed",
              isEstimated: false,
              merchant: null,
            });
          }

          // A room disappearing from an otherwise valid response means it is
          // no longer bookable for this rate/date. Carry forward its last
          // price only so availability can transition to false accurately.
          const previous = await ctx.db
            .select({
              roomTypeId: rateCurrent.roomTypeId,
              nightlyCents: rateCurrent.nightlyCents,
              totalCents: rateCurrent.totalCents,
              currency: rateCurrent.currency,
            })
            .from(rateCurrent)
            .where(
              and(
                eq(rateCurrent.propertyId, property.id),
                eq(rateCurrent.rateCode, rateCode),
                eq(rateCurrent.stayDate, stayDate),
                eq(rateCurrent.nights, 1),
                eq(rateCurrent.adults, 2),
                eq(rateCurrent.children, 0),
                eq(rateCurrent.available, true)
              )
            );

          for (const prior of previous) {
            if (prior.roomTypeId === null || seenRoomTypeIds.has(prior.roomTypeId)) continue;
            readings.push({
              propertyId: property.id,
              roomTypeId: prior.roomTypeId,
              rateCode,
              stayDate,
              nights: 1,
              adults: 2,
              children: 0,
              nightlyCents: prior.nightlyCents,
              totalCents: prior.totalCents,
              currency: prior.currency,
              available: false,
              source: "observed",
              isEstimated: false,
              merchant: null,
            });
          }
          checks.push({ propertyId:property.id, stayDate, rateCode, offered:offers.length > 0, checkedAt:new Date() });
        } catch (error) {
          ctx.stats.errorCount++;
          ctx.logger.warn(`${property.slug} ${stayDate} ${rateCode}: ${String(error)}`);
        }
      }

      if (readings.length >= 200) await emit(readings.splice(0));
    }

    if (readings.length > 0) await emit(readings);
    // Record coverage only after all associated prices were written. Failed
    // requests never turn into a false "unavailable" calendar cell.
    if (checks.length && !ctx.dryRun) {
      await ctx.db.insert(hotelRateChecks).values(checks).onConflictDoUpdate({
        target:[hotelRateChecks.propertyId,hotelRateChecks.stayDate,hotelRateChecks.rateCode],
        set:{ offered:sql`excluded.offered`, checkedAt:sql`excluded.checked_at` },
      });
    }
    ctx.logger.info(`${property.slug}: ${checks.length} successful rate checks`);
  },
};
