import { Hono } from "hono";
import { and, count, eq, gt, lt, ne } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb, type Db } from "../db/client";
import { bookings, openingHours, priceRules, venues, venueUnits } from "../db/schema";
import { addDays, checkBooking, closeMin, dayStartMs, dayStatus, daySlots, isDate, todayStr, toMin, weekdayOf, DAY_MS } from "../slots";
import type { Hours, PriceRule, Span } from "../slots";
import type { Env } from "../index";

export const booking = new Hono<{ Bindings: Env }>();

const MAX_OPEN_REQUESTS = 5; // unpaid bookings one customer can hold at once (no hold timer in the pitch)

async function loadVenue(db: Db, slug: string) {
  const [v] = await db.select().from(venues).where(eq(venues.slug, slug)).limit(1);
  if (!v || !v.published) return null;
  const [units, hrs, prices] = await Promise.all([
    db.select({ id: venueUnits.id, name: venueUnits.name }).from(venueUnits).where(eq(venueUnits.venueId, v.id)).orderBy(venueUnits.sortOrder),
    db.select().from(openingHours).where(eq(openingHours.venueId, v.id)),
    db.select().from(priceRules).where(eq(priceRules.venueId, v.id)),
  ]);
  const hours = new Map<number, Hours>(hrs.map((h) => [h.weekday, { opens: toMin(h.opensAt), closes: closeMin(h.closesAt) }]));
  const rules: PriceRule[] = prices.map((p) => ({ weekday: p.weekday, from: toMin(p.fromTime), to: closeMin(p.toTime), price: p.price }));
  return { v, units, hours, rules };
}

async function loadSpans(db: Db, venueId: string, fromMs: number, toMs: number): Promise<Span[]> {
  const rows = await db
    .select({ unitId: bookings.unitId, startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookings)
    .where(and(eq(bookings.venueId, venueId), ne(bookings.status, "cancelled"), lt(bookings.startsAt, new Date(toMs)), gt(bookings.endsAt, new Date(fromMs))));
  return rows.map((r) => ({ unitId: r.unitId, start: r.startsAt.getTime(), end: r.endsAt.getTime() }));
}

const pgCode = (e: unknown): string | undefined => {
  const x = e as { code?: string; cause?: { code?: string } } | null;
  return x?.code ?? x?.cause?.code;
};

// Month calendar: one entry per day with how full it is.
booking.get("/api/venues/:slug/availability", async (c) => {
  const month = c.req.query("month") ?? "";
  if (!/^\d{4}-\d{2}$/.test(month) || !isDate(`${month}-01`)) return c.json({ error: "Invalid month" }, 400);
  const db = createDb(c.env.DATABASE_URL);
  const ctx = await loadVenue(db, c.req.param("slug"));
  if (!ctx) return c.json({ error: "Not found" }, 404);
  const now = Date.now(), first = `${month}-01`;
  let end = first;
  while (end.startsWith(month)) end = addDays(end, 1);
  const spans = await loadSpans(db, ctx.v.id, dayStartMs(first), dayStartMs(end));
  const unitIds = ctx.units.map((u) => u.id);
  const days: { date: string; status: string; fill: number }[] = [];
  for (let d = first; d < end; d = addDays(d, 1)) {
    const r = dayStatus(d, ctx.hours.get(weekdayOf(d)), ctx.v.slotMinutes, unitIds, spans, now);
    days.push({ date: d, status: r.status, fill: Math.round(r.fill * 100) / 100 });
  }
  c.header("cache-control", "no-store");
  return c.json({ month, today: todayStr(now), days });
});

// Hour rings for one day and one unit.
booking.get("/api/venues/:slug/day", async (c) => {
  const date = c.req.query("date") ?? "";
  if (!isDate(date)) return c.json({ error: "Invalid date" }, 400);
  const db = createDb(c.env.DATABASE_URL);
  const ctx = await loadVenue(db, c.req.param("slug"));
  if (!ctx) return c.json({ error: "Not found" }, 404);
  const unit = ctx.units.find((u) => u.id === c.req.query("unit")) ?? ctx.units[0];
  if (!unit) return c.json({ error: "No bookable units" }, 404);
  const ds = dayStartMs(date);
  const spans = (await loadSpans(db, ctx.v.id, ds, ds + DAY_MS)).filter((s) => s.unitId === unit.id);
  const hours = ctx.hours.get(weekdayOf(date));
  c.header("cache-control", "no-store");
  return c.json({
    date, unitId: unit.id, slotMinutes: ctx.v.slotMinutes,
    open: hours ? { from: hours.opens, to: hours.closes } : null,
    slots: daySlots(date, hours, ctx.v.slotMinutes, spans, ctx.rules, Date.now()).map((s) => ({ start: s.start, state: s.state, price: s.price })),
  });
});

// Create a booking request (status awaiting_payment). Customer must be signed in.
booking.post("/api/bookings", async (c) => {
  const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  if (!session) return c.json({ error: "Sign in to book" }, 401);
  const body = (await c.req.json().catch(() => null)) as { slug?: string; unitId?: string; date?: string; start?: number; slots?: number } | null;
  if (!body || typeof body.slug !== "string" || typeof body.unitId !== "string" || typeof body.date !== "string") return c.json({ error: "Invalid request" }, 400);

  const db = createDb(c.env.DATABASE_URL);
  const ctx = await loadVenue(db, body.slug);
  if (!ctx) return c.json({ error: "Not found" }, 404);
  const unit = ctx.units.find((u) => u.id === body.unitId);
  if (!unit) return c.json({ error: "Unknown hall or pitch" }, 400);

  const check = checkBooking(body.date, Number(body.start), Number(body.slots), ctx.hours.get(isDate(body.date) ? weekdayOf(body.date) : -1), ctx.v.slotMinutes, ctx.rules, Date.now());
  if (!check.ok) return c.json({ error: check.error }, 400);

  const [{ n }] = await db.select({ n: count() }).from(bookings).where(and(eq(bookings.customerId, session.user.id), eq(bookings.status, "awaiting_payment"), gt(bookings.endsAt, new Date())));
  if (n >= MAX_OPEN_REQUESTS) return c.json({ error: `You have ${MAX_OPEN_REQUESTS} bookings waiting for payment. Pay one or wait for the venue to confirm.` }, 429);

  try {
    const [row] = await db.insert(bookings).values({
      businessId: ctx.v.businessId, venueId: ctx.v.id, unitId: unit.id, customerId: session.user.id,
      startsAt: check.startsAt, endsAt: check.endsAt, status: "awaiting_payment", price: check.price,
    }).returning({ id: bookings.id });
    return c.json({ id: row.id, status: "awaiting_payment", price: check.price, startsAt: check.startsAt.toISOString(), endsAt: check.endsAt.toISOString() }, 201);
  } catch (e) {
    if (pgCode(e) === "23P01") return c.json({ error: "Someone just booked that time. Please pick another." }, 409);
    throw e;
  }
});
