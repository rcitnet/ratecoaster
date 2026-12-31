import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
  collectorIssues,
  coverageIssues,
  decideHealthEmail,
  type CollectorHealthInput,
} from "./data-health-rules.js";

const now = new Date("2026-12-31T12:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60_000);
const healthy: CollectorHealthInput = {
  name: "hotel-rates",
  intervalMinutes: 360,
  latest: { status: "ok", startedAt: minutesAgo(60) },
  finished: { status: "ok", parsedCount: 5000, requestCount: 550, errorCount: 2 },
};
const keys = (input: Partial<CollectorHealthInput>) =>
  collectorIssues([{ ...healthy, ...input }], now).map((issue) => issue.key);

describe("collector health", () => {
  test("stays quiet for a normal run with a few timeouts", () => {
    assert.deepEqual(keys({}), []);
  });
  test("a five-minute job is allowed one slow run but not an hour", () => {
    const waits = { name: "wait-times", intervalMinutes: 5 };
    assert.deepEqual(keys({ ...waits, latest: { status: "ok", startedAt: minutesAgo(20) } }), []);
    assert.deepEqual(keys({ ...waits, latest: { status: "ok", startedAt: minutesAgo(45) } }), ["late:wait-times"]);
  });
  test("a long crawl in progress is not late, but a hung one is stuck", () => {
    assert.deepEqual(keys({ latest: { status: "running", startedAt: minutesAgo(50) } }), []);
    assert.deepEqual(keys({ latest: { status: "running", startedAt: minutesAgo(400) } }), ["stuck:hotel-rates"]);
  });
  test("reports failures, empty runs and high error rates", () => {
    const run = healthy.finished!;
    assert.deepEqual(keys({ finished: { ...run, status: "failed" } }), ["failed:hotel-rates"]);
    assert.deepEqual(keys({ finished: { ...run, parsedCount: 0 } }), ["empty:hotel-rates"]);
    assert.deepEqual(keys({ finished: { ...run, errorCount: 275 } }), ["errors:hotel-rates"]);
  });
});

describe("price coverage", () => {
  const group = "Annual Passholder hotel rates";
  test("catches a whole rate plan disappearing while runs still succeed", () => {
    const issues = coverageIssues([
      { name: "Hotel A", group, upcomingDates: 0 },
      { name: "Hotel B", group, upcomingDates: 0 },
      { name: "Hotel A", group: "Standard hotel rates", upcomingDates: 360 },
    ]);
    assert.deepEqual(issues.map((issue) => issue.key), [`no-coverage:${group}`]);
  });
  test("names the hotels when only some are missing", () => {
    const [issue] = coverageIssues([
      { name: "Hotel A", group, upcomingDates: 12 },
      { name: "Hotel B", group, upcomingDates: 0 },
    ]);
    assert.match(issue!.message, /no upcoming prices for Hotel B\./);
  });
});

describe("alert pacing", () => {
  test("partial recovery waits for the daily reminder, while a new loss alerts immediately", () => {
    const partial = (names: string) => ({ key: "partial-coverage:APH:" + names, message: "" });
    const all = { key: "no-coverage:APH", message: "" };
    const prev = { keys: [partial("A|B|C").key], sentAt: minutesAgo(55).toISOString() };
    assert.equal(decideHealthEmail([partial("B|C")], prev, now), null);
    assert.equal(decideHealthEmail([partial("C")], { ...prev, keys: [all.key] }, now), null);
    assert.equal(decideHealthEmail([partial("B|D")], prev, now), "problem");
    assert.equal(decideHealthEmail([all], prev, now), "problem");
    assert.equal(decideHealthEmail([partial("B")], prev, new Date(now.getTime() + 86400000)), "problem");
    assert.equal(decideHealthEmail([], prev, now), "resolved");
  });
  const issue = { key: "late:x", message: "x" };
  const sent = (hours: number) => ({ keys: ["late:x"], sentAt: minutesAgo(hours * 60).toISOString() });
  test("sends new problems at once, repeats daily, and closes the loop once", () => {
    assert.equal(decideHealthEmail([issue], null, now), "problem");
    assert.equal(decideHealthEmail([issue], sent(3), now), null);
    assert.equal(decideHealthEmail([issue], sent(25), now), "problem");
    assert.equal(decideHealthEmail([issue, { key: "new", message: "" }], sent(3), now), "problem");
    assert.equal(decideHealthEmail([], sent(3), now), "resolved");
    assert.equal(decideHealthEmail([], { keys: [], sentAt: now.toISOString() }, now), null);
  });
});
