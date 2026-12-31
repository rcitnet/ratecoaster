/**
 * What counts as broken data, kept free of the database so it can be tested.
 *
 * These rules look at outcomes, not only at whether jobs ran. In December 2026
 * every passholder rate vanished while each run still reported "ok", because
 * Universal had relabelled the plan and the pages were read as sold out. The
 * only place that showed was the data itself.
 */

export interface HealthIssue {
  /** Stable across runs, so an ongoing problem is not re-announced hourly. */
  key: string;
  message: string;
}

export interface CollectorHealthInput {
  name: string;
  intervalMinutes: number;
  /** Start of the newest run, whatever its state. */
  latest: { status: string; startedAt: Date } | null;
  /** Newest run that is no longer in progress. */
  finished: {
    status: string;
    parsedCount: number;
    requestCount: number;
    errorCount: number;
  } | null;
}

/** Below this, a five-minute job would alert on a single slow run. */
const MIN_LATE_MINUTES = 30;
/** A full hotel pass takes about 45 minutes; three hours means it hung. */
const STUCK_MINUTES = 180;
/** Occasional timeouts are normal. A quarter of all requests failing is not. */
const MAX_ERROR_RATIO = 0.25;

export function collectorIssues(collectors: CollectorHealthInput[], now: Date): HealthIssue[] {
  const issues: HealthIssue[] = [];
  for (const collector of collectors) {
    const { name, latest, finished } = collector;
    if (!latest) {
      issues.push({ key: `never-ran:${name}`, message: `${name} is switched on but has never run.` });
      continue;
    }

    const age = Math.round((now.getTime() - latest.startedAt.getTime()) / 60_000);
    const running = latest.status === "running";
    if (running && age > STUCK_MINUTES) {
      issues.push({ key: `stuck:${name}`, message: `${name} has been running for ${age} minutes and is probably stuck.` });
    } else if (!running && age > Math.max(MIN_LATE_MINUTES, collector.intervalMinutes * 2)) {
      issues.push({
        key: `late:${name}`,
        message: `${name} last ran ${age} minutes ago but should run every ${collector.intervalMinutes}.`,
      });
    }

    if (!finished) continue;
    if (finished.status === "failed") {
      issues.push({ key: `failed:${name}`, message: `The last ${name} run failed.` });
    } else if (finished.parsedCount === 0) {
      issues.push({ key: `empty:${name}`, message: `The last ${name} run finished but read no records.` });
    } else if (
      finished.requestCount > 0 &&
      finished.errorCount / finished.requestCount > MAX_ERROR_RATIO
    ) {
      issues.push({
        key: `errors:${name}`,
        message: `${finished.errorCount} of ${finished.requestCount} requests failed in the last ${name} run.`,
      });
    }
  }
  return issues;
}

export interface CoverageInput {
  /** Hotel, ticket product, and so on. */
  name: string;
  /** Items are compared within a group, e.g. "Annual Passholder rates". */
  group: string;
  upcomingDates: number;
}

/**
 * Groups that used to have future prices and now have none, in whole or part.
 *
 * Callers only pass items that have been collected at least once, so something
 * never offered for a hotel is not reported as missing.
 */
export function coverageIssues(items: CoverageInput[]): HealthIssue[] {
  const groups = new Map<string, CoverageInput[]>();
  for (const item of items) groups.set(item.group, [...(groups.get(item.group) ?? []), item]);

  const issues: HealthIssue[] = [];
  for (const [group, members] of groups) {
    const empty = members.filter((item) => item.upcomingDates === 0).map((item) => item.name).sort();
    if (empty.length === 0) continue;
    issues.push(
      empty.length === members.length
        ? {
            key: `no-coverage:${group}`,
            message: `${group}: no upcoming prices at all (${members.length} tracked).`,
          }
        : {
            key: `partial-coverage:${group}:${empty.join("|")}`,
            message: `${group}: no upcoming prices for ${empty.join(", ")}.`,
          }
    );
  }
  return issues;
}

export interface AlertState {
  keys: string[];
  sentAt: string;
}

/** Repeat an unresolved alert this often, so it is neither spam nor forgotten. */
export const REMINDER_HOURS = 24;

function alreadyReported(key: string, known: Set<string>): boolean {
  if (known.has(key)) return true;
  // A shrinking list changes the key, but only newly missing properties or
  // products should trigger another immediate alert.
  const partial = /^partial-coverage:([^:]+):(.+)$/.exec(key);
  if (!partial) return false;
  const [, group, names] = partial;
  if (known.has(`no-coverage:${group}`)) return true;
  const prefix = `partial-coverage:${group}:`;
  const prior = new Set([...known].filter((k) => k.startsWith(prefix))
    .flatMap((k) => k.slice(prefix.length).split("|")));
  return names!.split("|").every((name) => prior.has(name));
}

export function decideHealthEmail(
  issues: HealthIssue[],
  previous: AlertState | null,
  now: Date
): "problem" | "resolved" | null {
  const known = new Set(previous?.keys ?? []);
  if (issues.length === 0) return known.size > 0 ? "resolved" : null;
  if (issues.some((issue) => !alreadyReported(issue.key, known))) return "problem";
  const hours = (now.getTime() - Date.parse(previous!.sentAt)) / 3_600_000;
  return hours >= REMINDER_HOURS ? "problem" : null;
}
