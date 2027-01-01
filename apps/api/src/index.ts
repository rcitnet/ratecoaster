import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import { desc } from "drizzle-orm";
import { getDb } from "@ratecoaster/db";
import { collectorRuns } from "@ratecoaster/db/schema";
import { dealsRouter, propertiesRouter, ratesRouter } from "./routes/rates.js";
import { expressRouter, ticketsRouter } from "./routes/tickets.js";
import { waitsRouter } from "./routes/waits.js";
import { crowdsRouter } from "./routes/crowds.js";
import { flightsRouter } from "./routes/flights.js";
import { plannerRouter } from "./routes/planner.js";
import { outboundRouter } from "./routes/outbound.js";
import { pushRouter } from "./routes/push.js";
import { watchesRouter } from "./routes/watches.js";
import { tripsRouter } from "./routes/trips.js";
import { siteRouter } from "./routes/site.js";
import { socialMediaRouter } from "./routes/social-media.js";
import { COLLECTORS } from "./jobs/registry.js";
import { csrfProtection } from "./lib/csrf.js";
import { rateLimitByIp } from "./lib/rate-limit.js";

const app = new Hono();

app.use("*", logger());
app.use(
  "*",
  secureHeaders({
    referrerPolicy: "strict-origin-when-cross-origin",
    permissionsPolicy: {
      camera: [],
      geolocation: [],
      microphone: [],
      payment: [],
      usb: [],
    },
  })
);
const allowedOrigins = [
  ...(process.env.CORS_ORIGINS ?? "http://localhost:3000").split(","),
  ...(process.env.WEB_ORIGIN ? [process.env.WEB_ORIGIN] : []),
]
  .map((origin) => origin.trim())
  .filter(Boolean);

app.use(
  "*",
  cors({
    // Explicit origin list rather than `*`, because the watch endpoints are
    // authenticated and will send credentials.
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use("*", csrfProtection(allowedOrigins));

const DEMO = process.env.DEMO_MODE === "1";

app.get("/health", (c) => c.json({ ok: true, service: "ratecoaster-api", demo: DEMO }));

/*
 * Auth runs before every route, including public ones. "anonymous" is a tier
 * with real entitlements, not the absence of a user, so routes never have to
 * branch on whether someone is signed in — they ask what the tier permits.
 *
 * In demo mode a lightweight cookie stands in for a real session so the gating
 * is demonstrable without Postgres.
 */
if (DEMO) {
  const { demoAuthMiddleware } = await import("./demo.js");
  app.use("*", demoAuthMiddleware);
} else {
  const { authMiddleware } = await import("./lib/auth.js");
  app.use("*", authMiddleware);
}

/*
 * Demo routes are registered FIRST so they shadow the database-backed ones.
 * This lets the whole UI be explored — with real live wait times — before
 * Postgres exists or any booking endpoint has been captured.
 */
if (DEMO) {
  const { demoApp } = await import("./demo.js");
  app.route("/", demoApp);
  console.log("DEMO MODE: wait times are real; hotel/ticket/Express prices are sample data.");
}

/**
 * GET /v1/status
 *
 * Operational truth for the whole pipeline: which collectors exist, which are
 * configured, and when each last produced data.
 *
 * Gated behind requireAdmin in production so operational run cadences and
 * record counts are only visible to staff (never advertised to scrapers).
 */
if (!DEMO) {
  const { requireAdmin } = await import("./lib/admin.js");
  app.use("/v1/status", requireAdmin);
}

app.get("/v1/status", async (c) => {
  const db = getDb();
  const runs = await db
    .select()
    .from(collectorRuns)
    .orderBy(desc(collectorRuns.startedAt))
    .limit(50);

  const latest = new Map<string, (typeof runs)[number]>();
  for (const run of runs) {
    if (!latest.has(run.collector)) latest.set(run.collector, run);
  }

  return c.json({
    collectors: COLLECTORS.map((collector) => {
      const run = latest.get(collector.name);
      return {
        name: collector.name,
        description: collector.description,
        intervalMinutes: collector.intervalMinutes,
        lastRun: run
          ? {
              status: run.status,
              startedAt: run.startedAt.toISOString(),
              finishedAt: run.finishedAt?.toISOString() ?? null,
              parsedCount: run.parsedCount,
              writtenCount: run.writtenCount,
              errorCount: run.errorCount,
              ageMinutes: Math.round((Date.now() - run.startedAt.getTime()) / 60_000),
              // Stale means "should have run by now and did not".
              stale:
                (Date.now() - run.startedAt.getTime()) / 60_000 > collector.intervalMinutes * 2,
            }
          : null,
      };
    }),
  });
});

if (!DEMO) {
  const { authRouter } = await import("./routes/auth.js");
  app.route("/v1/auth", authRouter);

  // Admin is gated by requireAdmin, which 404s for everyone else so the routes
  // are indistinguishable from a typo to anyone probing the public domain.
  const { adminRouter } = await import("./routes/admin.js");
  const { requireAdmin } = await import("./lib/admin.js");
  app.use("/v1/admin", requireAdmin);
  app.use("/v1/admin/*", requireAdmin);
  app.route("/v1/admin", adminRouter);
}

// Public price reads are intentionally generous for normal browsing, while
// putting a firm ceiling on scripts that would otherwise scrape bulk datasets
// or occupy the small DB connection pool indefinitely.
app.use(
  "/v1/trips/quote",
  rateLimitByIp({ namespace: "trip-quote", limit: 30, windowMs: 60_000 })
);
app.use(
  "/v1/planner/*",
  rateLimitByIp({ namespace: "planner", limit: 30, windowMs: 60_000 })
);
app.use(
  "/v1/rates/:slug/history",
  rateLimitByIp({ namespace: "rate-history", limit: 30, windowMs: 60_000 })
);
const ratesReadLimit = rateLimitByIp({
  namespace: "rates-read",
  limit: 120,
  windowMs: 60_000,
});
app.use("/v1/rates", ratesReadLimit);
app.use("/v1/rates/*", ratesReadLimit);
const publicCatalogReadLimit = rateLimitByIp({
  namespace: "catalog-read",
  limit: 60,
  windowMs: 60_000,
});
app.use("/v1/tickets", publicCatalogReadLimit);
app.use("/v1/tickets/*", publicCatalogReadLimit);
app.use("/v1/express-pass", publicCatalogReadLimit);
app.use("/v1/express-pass/*", publicCatalogReadLimit);
app.use("/v1/deals", publicCatalogReadLimit);
app.use("/v1/deals/*", publicCatalogReadLimit);
app.use("/v1/properties", publicCatalogReadLimit);
app.use("/v1/properties/*", publicCatalogReadLimit);
app.use("/v1/waits", publicCatalogReadLimit);
app.use("/v1/waits/*", publicCatalogReadLimit);
app.use("/v1/flights", publicCatalogReadLimit);
app.use("/v1/flights/*", publicCatalogReadLimit);
app.use("/v1/site", publicCatalogReadLimit);
app.use("/v1/site/*", publicCatalogReadLimit);
app.use(
  "/v1/crowds/*",
  rateLimitByIp({ namespace: "crowd-calendar", limit: 30, windowMs: 60_000 })
);
app.use(
  "/v1/outbound/*",
  rateLimitByIp({ namespace: "outbound", limit: 120, windowMs: 60_000 })
);
const accountWriteLimit = rateLimitByIp({
  namespace: "account-writes",
  limit: 30,
  windowMs: 60_000,
});
app.use("/v1/watches", accountWriteLimit);
app.use("/v1/watches/*", accountWriteLimit);
app.use("/v1/push/*", accountWriteLimit);

app.route("/v1/site", siteRouter);
app.route("/v1/social", socialMediaRouter);
app.route("/v1/properties", propertiesRouter);
app.route("/v1/rates", ratesRouter);
app.route("/v1/deals", dealsRouter);
app.route("/v1/tickets", ticketsRouter);
app.route("/v1/express-pass", expressRouter);
app.route("/v1/waits", waitsRouter);
app.route("/v1/crowds", crowdsRouter);
app.route("/v1/trips", tripsRouter);
app.route("/v1/flights", flightsRouter);
app.route("/v1/planner", plannerRouter);
app.route("/v1/outbound", outboundRouter);
app.route("/v1/push", pushRouter);
app.route("/v1/watches", watchesRouter);

app.notFound((c) => c.json({ error: { code: "not_found", message: "no such route" } }, 404));

app.onError((err, c) => {
  console.error(err);
  return c.json({ error: { code: "internal", message: "unexpected error" } }, 500);
});

const port = Number(process.env.API_PORT ?? 8787);

if (process.env.NODE_ENV !== "test") {
  serve({ fetch: app.fetch, port }, (info) => {
    console.log(`ratecoaster-api listening on http://localhost:${info.port}`);
  });
}

export default app;
