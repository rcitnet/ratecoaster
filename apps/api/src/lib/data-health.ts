import { and, desc, eq, inArray, isNotNull, ne, sql } from "drizzle-orm";
import { getDb } from "@ratecoaster/db";
import {
  collectorRuns,
  properties,
  rateCurrent,
  siteSettings,
  ticketPriceCurrent,
  ticketProducts,
  users,
} from "@ratecoaster/db/schema";
import { RATE_CODE_LABELS } from "@ratecoaster/shared";
import { todayInTimezone } from "../collectors/framework/dates.js";
import { COLLECTORS } from "../jobs/registry.js";
import {
  collectorIssues,
  coverageIssues,
  type AlertState,
  type CollectorHealthInput,
  type CoverageInput,
  type HealthIssue,
} from "./data-health-rules.js";
import { getAllCollectorSettings } from "./settings.js";

const STATE_KEY = "data-health-alert";

/** Everything currently wrong with the collected data, worst first. */
export async function getDataHealth(now = new Date()): Promise<HealthIssue[]> {
  const db = getDb();
  const today = todayInTimezone("America/New_York");
  const settings = await getAllCollectorSettings();
  // Dry-run and disabled collectors are switched off on purpose.
  const live = COLLECTORS.filter((collector) => {
    const setting = settings.get(collector.name);
    return setting?.enabled === true && setting.dryRun === false;
  });

  const runFields = {
    collector: collectorRuns.collector,
    status: collectorRuns.status,
    startedAt: collectorRuns.startedAt,
    parsedCount: collectorRuns.parsedCount,
    requestCount: collectorRuns.requestCount,
    errorCount: collectorRuns.errorCount,
  };
  const names = live.map((collector) => collector.name);
  const [latestRuns, finishedRuns, rateRows, ticketRows] = await Promise.all([
    names.length
      ? db
          .selectDistinctOn([collectorRuns.collector], runFields)
          .from(collectorRuns)
          .where(inArray(collectorRuns.collector, names))
          .orderBy(collectorRuns.collector, desc(collectorRuns.startedAt))
      : [],
    names.length
      ? db
          .selectDistinctOn([collectorRuns.collector], runFields)
          .from(collectorRuns)
          .where(and(inArray(collectorRuns.collector, names), ne(collectorRuns.status, "running")))
          .orderBy(collectorRuns.collector, desc(collectorRuns.startedAt))
      : [],
    db
      .select({
        name: properties.name,
        rateCode: rateCurrent.rateCode,
        upcoming: sql<number>`count(distinct ${rateCurrent.stayDate}) filter (where ${rateCurrent.available} and ${rateCurrent.stayDate} >= ${today})::int`,
      })
      .from(rateCurrent)
      .innerJoin(properties, eq(properties.id, rateCurrent.propertyId))
      .where(eq(properties.active, true))
      .groupBy(properties.name, rateCurrent.rateCode),
    db
      .select({
        name: ticketProducts.name,
        kind: ticketProducts.kind,
        upcoming: sql<number>`count(distinct ${ticketPriceCurrent.validDate}) filter (where ${ticketPriceCurrent.available} and ${ticketPriceCurrent.validDate} >= ${today})::int`,
      })
      .from(ticketPriceCurrent)
      .innerJoin(ticketProducts, eq(ticketProducts.id, ticketPriceCurrent.productId))
      .where(and(eq(ticketProducts.active, true), isNotNull(ticketPriceCurrent.validDate)))
      .groupBy(ticketProducts.id, ticketProducts.name, ticketProducts.kind),
  ]);

  const latest = new Map(latestRuns.map((run) => [run.collector, run]));
  const finished = new Map(finishedRuns.map((run) => [run.collector, run]));
  const collectors: CollectorHealthInput[] = live.map((collector) => ({
    name: collector.name,
    intervalMinutes: settings.get(collector.name)?.intervalMinutes ?? collector.intervalMinutes,
    latest: latest.get(collector.name) ?? null,
    finished: finished.get(collector.name) ?? null,
  }));

  const coverage: CoverageInput[] = [
    ...rateRows.map((row) => ({
      name: row.name,
      group: `${RATE_CODE_LABELS[row.rateCode] ?? row.rateCode} hotel rates`,
      upcomingDates: row.upcoming,
    })),
    ...ticketRows.map((row) => ({
      name: row.name,
      group: row.kind === "express-pass" ? "Express Pass prices" : "Ticket prices",
      upcomingDates: row.upcoming,
    })),
  ];

  return [...coverageIssues(coverage), ...collectorIssues(collectors, now)];
}

export async function readAlertState(): Promise<AlertState | null> {
  const [row] = await getDb()
    .select({ value: siteSettings.value })
    .from(siteSettings)
    .where(eq(siteSettings.key, STATE_KEY))
    .limit(1);
  const value = row?.value as Partial<AlertState> | undefined;
  return Array.isArray(value?.keys) && typeof value.sentAt === "string"
    ? { keys: value.keys, sentAt: value.sentAt }
    : null;
}

export async function writeAlertState(state: AlertState): Promise<void> {
  const value = { ...state };
  await getDb()
    .insert(siteSettings)
    .values({ key: STATE_KEY, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: siteSettings.key, set: { value, updatedAt: new Date() } });
}

/** ADMIN_ALERT_EMAIL when set, otherwise every admin account. */
export async function alertRecipients(): Promise<string[]> {
  const configured = (process.env.ADMIN_ALERT_EMAIL ?? "")
    .split(",")
    .map((address) => address.trim())
    .filter(Boolean);
  if (configured.length > 0) return configured;
  const rows = await getDb()
    .select({ email: users.email })
    .from(users)
    .where(and(eq(users.tier, "admin"), isNotNull(users.email)));
  return rows.map((row) => row.email!);
}
