import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Hono } from "hono";
import {
  MemoryRateLimitStore,
  opaqueRateLimitKey,
  rateLimitByIp,
} from "./rate-limit.js";

describe("MemoryRateLimitStore", () => {
  test("blocks after the limit and opens a fresh window after reset", () => {
    const store = new MemoryRateLimitStore();
    const start = Date.UTC(2026, 8, 2, 12);

    assert.equal(store.take("visitor", 2, 60_000, start).allowed, true);
    assert.equal(store.take("visitor", 2, 60_000, start + 1).allowed, true);
    const blocked = store.take("visitor", 2, 60_000, start + 2);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.remaining, 0);
    assert.equal(blocked.retryAfterSeconds, 60);
    assert.equal(store.take("visitor", 2, 60_000, start + 60_000).allowed, true);
  });

  test("hashes normalized identifiers instead of retaining personal data", () => {
    const lower = opaqueRateLimitKey("magic-email", " Traveler@Example.com ");
    assert.equal(lower, opaqueRateLimitKey("magic-email", "traveler@example.com"));
    assert.doesNotMatch(lower, /traveler|example/i);
  });

  test("caps stored buckets to prevent unbounded memory growth", () => {
    const store = new MemoryRateLimitStore(3);
    const start = Date.UTC(2026, 8, 2, 12);

    store.take("ip-1", 5, 60_000, start);
    store.take("ip-2", 5, 60_000, start);
    store.take("ip-3", 5, 60_000, start);
    store.take("ip-4", 5, 60_000, start);

    assert.equal(store.size, 3);
  });
});

test("IP middleware trusts Caddy's final forwarded address and returns 429 headers", async () => {
  const app = new Hono();
  const store = new MemoryRateLimitStore();
  app.use("*", rateLimitByIp({ namespace: "test", limit: 2, windowMs: 60_000, store }));
  app.get("/", (c) => c.json({ ok: true }));

  const request = () => app.request("/", { headers: { "x-forwarded-for": "198.51.100.7" } });
  assert.equal((await request()).status, 200);
  assert.equal((await request()).status, 200);
  const blocked = await request();
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("RateLimit-Remaining"), "0");
  assert.ok(Number(blocked.headers.get("Retry-After")) >= 1);
  const body = await blocked.json() as { error: { code: string } };
  assert.equal(body.error.code, "rate_limited");
});

test("IP middleware uses CF-Connecting-IP only when TRUST_CLOUDFLARE_HEADERS=1", async () => {
  const prev = process.env.TRUST_CLOUDFLARE_HEADERS;
  try {
    const app = new Hono();
    const store = new MemoryRateLimitStore();
    app.use("*", rateLimitByIp({ namespace: "cf-test", limit: 1, windowMs: 60_000, store }));
    app.get("/", (c) => c.json({ ok: true }));

    delete process.env.TRUST_CLOUDFLARE_HEADERS;
    // Ignored when unset: both requests share the X-Forwarded-For bucket.
    assert.equal(
      (await app.request("/", {
        headers: { "x-forwarded-for": "172.68.1.10", "cf-connecting-ip": "203.0.113.1" },
      })).status,
      200
    );
    assert.equal(
      (await app.request("/", {
        headers: { "x-forwarded-for": "172.68.1.10", "cf-connecting-ip": "203.0.113.2" },
      })).status,
      429
    );

    process.env.TRUST_CLOUDFLARE_HEADERS = "1";
    // Honored when enabled: distinct visitor IPs behind the same Cloudflare edge get separate buckets.
    assert.equal(
      (await app.request("/", {
        headers: { "x-forwarded-for": "172.68.1.10", "cf-connecting-ip": "203.0.113.10" },
      })).status,
      200
    );
    assert.equal(
      (await app.request("/", {
        headers: { "x-forwarded-for": "172.68.1.10", "cf-connecting-ip": "203.0.113.11" },
      })).status,
      200
    );
    assert.equal(
      (await app.request("/", {
        headers: { "x-forwarded-for": "172.68.1.10", "cf-connecting-ip": "203.0.113.10" },
      })).status,
      429
    );
  } finally {
    if (prev === undefined) delete process.env.TRUST_CLOUDFLARE_HEADERS;
    else process.env.TRUST_CLOUDFLARE_HEADERS = prev;
  }
});
