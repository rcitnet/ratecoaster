import { Hono } from "hono";
import { and, asc, count, eq, lt, sql } from "drizzle-orm";
import { getDb } from "@ratecoaster/db";
import { properties, roomTypes, ticketProducts, watches } from "@ratecoaster/db/schema";
import { CreateWatch, ENTITLEMENTS } from "@ratecoaster/shared";
import { tierOf } from "../lib/entitlements.js";

export const watchesRouter = new Hono();

/**
 * Saved trips, and the alerts attached to them.
 *
 * The site has promised this since launch — "watch 5 trips at once", "we email
 * you the moment your dates get cheaper" — while the endpoint did not exist.
 * The tables, types and entitlements were all designed; only the middle was
 * missing, which is why nothing failed loudly.
 */

watchesRouter.get("/", async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: { code: "unauthorized", message: "sign in first" } }, 401);
  }

  const db = getDb();
  const rows = await db
    .select({
      id: watches.id,
      kind: watches.kind,
      propertyId: watches.propertyId,
      ticketProductId: watches.ticketProductId,
      propertySlug: properties.slug,
      propertyName: properties.name,
      destination: watches.destination,
      rateCode: watches.rateCode,
      checkIn: watches.checkIn,
      checkOut: watches.checkOut,
      rooms: watches.rooms,
      roomTypeId: watches.roomTypeId,
      adults: watches.adults,
      children: watches.children,
      thresholdCents: watches.thresholdCents,
      bookedNightlyCents: watches.bookedNightlyCents,
      channels: watches.channels,
      active: watches.active,
      createdAt: watches.createdAt,
      lastNotifiedAt: watches.lastNotifiedAt,
      lastNotifiedCents: watches.lastNotifiedCents,
      baselineAt: watches.baselineAt,
      baselineCents: watches.baselineCents,
      ticketProductSlug: ticketProducts.slug,
      ticketProductName: ticketProducts.name,
    })
    .from(watches)
    .leftJoin(properties, eq(properties.id, watches.propertyId))
    .leftJoin(ticketProducts, eq(ticketProducts.id, watches.ticketProductId))
    .where(and(eq(watches.userId, user.userId), eq(watches.active, true)))
    .orderBy(asc(watches.checkIn));

  return c.json(
    rows.map((r) => ({
      id: r.id,
      userId: user.userId,
      target: {
        kind: r.kind,
        propertyId: r.propertyId,
        ticketProductId: r.ticketProductId,
        destination: r.destination,
        rateCode: r.rateCode,
        checkIn: r.checkIn,
        checkOut: r.checkOut,
        rooms: r.rooms,
        roomTypeId: r.roomTypeId,
        adults: r.adults,
        children: r.children,
      },
      thresholdCents: r.thresholdCents,
      bookedNightlyCents: r.bookedNightlyCents,
      channels: r.channels,
      active: r.active,
      createdAt: r.createdAt.toISOString(),
      lastNotifiedAt: r.lastNotifiedAt?.toISOString() ?? null,
      lastNotifiedCents: r.lastNotifiedCents,
      baselineAt: r.baselineAt?.toISOString() ?? null,
      baselineCents: r.baselineCents,
      propertySlug: r.propertySlug,
      propertyName: r.propertyName,
      ticketProductSlug: r.ticketProductSlug,
      ticketProductName: r.ticketProductName,
    }))
  );
});

watchesRouter.post("/", async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: { code: "unauthorized", message: "sign in first" } }, 401);
  }

  const body = await c.req.json().catch(() => null);
  const parsed = CreateWatch.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: { code: "invalid_body", message: "bad watch", details: parsed.error.flatten() } },
      400
    );
  }
  const input = parsed.data;

  if (input.channels.some((channel) => channel !== "email" && channel !== "expo-push")) {
    return c.json(
      {
        error: {
          code: "unsupported_channel",
          message: "Only email and mobile push alerts are available right now.",
        },
      },
      400
    );
  }

  if ((input.bookedNightlyCents ?? 0) > 1_000_000 ||
      Date.parse(input.target.checkOut) - Date.parse(input.target.checkIn) > 30 * 86400000) {
    return c.json({ error: { code: "invalid_body", message: "Watch up to 30 nights at up to $10,000 per room per night." } }, 400);
  }
  if (input.target.checkOut <= input.target.checkIn) {
    return c.json(
      { error: { code: "invalid_body", message: "check-out must be after check-in" } },
      400
    );
  }

  /*
   * The limit is enforced here, not in the UI.
   *
   * "Watch 5 trips at once" is a tier entitlement, and an entitlement checked
   * only in the browser is a suggestion. This is the same principle as the
   * date-window gating: the server decides.
   */
  const db = getDb();
  const today = new Date().toISOString().slice(0, 10);
  // Completed trips are no longer "at once" and must not consume the limit.
  await db
    .update(watches)
    .set({ active: false })
    .where(and(eq(watches.userId, user.userId), eq(watches.active, true), lt(watches.checkOut, today)));

  let normalizedDestination = input.target.destination;
  if (input.target.propertyId) {
    const [property] = await db
      .select({ id: properties.id, destination: properties.destination })
      .from(properties)
      .where(and(eq(properties.id, input.target.propertyId), eq(properties.active, true)))
      .limit(1);
    if (!property) {
      return c.json({ error: { code: "invalid_target", message: "That hotel is not available." } }, 400);
    }
    if (normalizedDestination && normalizedDestination !== property.destination) {
      return c.json({ error: { code: "invalid_target", message: "That hotel is in a different destination." } }, 400);
    }
    // Older clients omitted this for property-specific hotel watches. Store the
    // canonical value so links, expiration and time-zone handling stay correct.
    if (input.target.roomTypeId) {
      const [room] = await db.select({ id: roomTypes.id }).from(roomTypes)
        .where(and(eq(roomTypes.id, input.target.roomTypeId), eq(roomTypes.propertyId, property.id)));
      if (!room) return c.json({ error: { code: "invalid_target", message: "Choose a room at this hotel." } }, 400);
    }
    normalizedDestination = property.destination;
  }

  if (input.target.ticketProductId) {
    const [product] = await db
      .select({ kind: ticketProducts.kind, destination: ticketProducts.destination })
      .from(ticketProducts)
      .where(and(eq(ticketProducts.id, input.target.ticketProductId), eq(ticketProducts.active, true)))
      .limit(1);
    const expectedKind = input.target.kind === "express" ? "express-pass" : null;
    if (
      !product ||
      (expectedKind ? product.kind !== expectedKind : product.kind === "express-pass") ||
      product.destination !== input.target.destination
    ) {
      return c.json({ error: { code: "invalid_target", message: "That price product is not available." } }, 400);
    }
  }
  const entitlements = ENTITLEMENTS[tierOf(c)];
  const createdId = await db.transaction(async (tx) => {
    // Serialize creations for one account so two simultaneous clicks cannot
    // both pass the count check and exceed the entitlement.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${user.userId}))`);
    const [existing] = await tx
      .select({ n: count() })
      .from(watches)
      .where(and(eq(watches.userId, user.userId), eq(watches.active, true)));
    if ((existing?.n ?? 0) >= entitlements.maxWatches) return null;

    const [created] = await tx
      .insert(watches)
      .values({
        userId: user.userId,
        kind: input.target.kind,
        ticketProductId: input.target.ticketProductId,
        propertyId: input.target.propertyId,
        destination: normalizedDestination,
        rateCode: input.target.rateCode,
        checkIn: input.target.checkIn,
        checkOut: input.target.checkOut,
        rooms: input.target.rooms ?? 1,
        roomTypeId: input.target.roomTypeId,
        adults: input.target.adults,
        children: input.target.children,
        thresholdCents: input.thresholdCents,
        bookedNightlyCents: input.bookedNightlyCents,
        channels: input.channels,
      })
      .returning({ id: watches.id });
    return created!.id;
  });

  if (createdId === null) {
    return c.json(
      {
        error: {
          code: "limit_reached",
          message: `Your plan watches ${entitlements.maxWatches} trips at once. Remove one to add another.`,
          details: { maxWatches: entitlements.maxWatches },
        },
      },
      409
    );
  }

  return c.json({ id: createdId, ok: true }, 201);
});

watchesRouter.delete("/:id", async (c) => {
  const user = c.get("user");
  if (!user) {
    return c.json({ error: { code: "unauthorized", message: "sign in first" } }, 401);
  }

  /*
   * Scoped to the owner in the WHERE clause rather than fetched-then-checked.
   * A delete that matches zero rows for the wrong user is indistinguishable
   * from one for a watch that never existed, which is exactly what we want to
   * tell an attacker probing IDs.
   */
  await getDb()
    .delete(watches)
    .where(and(eq(watches.id, c.req.param("id")), eq(watches.userId, user.userId)));

  return c.json({ ok: true });
});
