import { Hono } from "hono";
import { and, count, desc, eq, gt, inArray, isNotNull, lt, lte, ne, or } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb, type Db } from "../db/client";
import { bookings, openingHours, priceRules, venues, venueUnits } from "../db/schema";
import { addDays, checkBooking, closeMin, dayStartMs, dayStatus, daySlots, isDate, todayStr, toMin, weekdayOf, DAY_MS } from "../slots";
import type { Hours, PriceRule, Span } from "../slots";
import type { Env } from "../index";

export const booking = new Hono<{ Bindings: Env }>();

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_OPEN_REQUESTS = 5; // unpaid bookings one customer can hold at once (no hold timer in the pitch)

// Unpaid requests whose payment window has passed are released (checked whenever bookings are read or written; no timer needed).
export async function expireStale(db: Db) {
  await db.update(bookings).set({ status: "cancelled" }).where(and(eq(bookings.status, "awaiting_payment"), isNotNull(bookings.expiresAt), lte(bookings.expiresAt, new Date())));
}

// Venue booking limits (length and how far ahead). Owners are not held to these.
export function limitError(v: { minSlots: number; maxSlots: number; maxAdvanceDays: number; slotMinutes: number }, date: string, slots: number, now: number): string | null {
  const per = v.slotMinutes === 60 ? "hour" : `${v.slotMinutes}-minute slot`;
  if (slots < v.minSlots) return `This venue needs at least ${v.minSlots} ${per}${v.minSlots === 1 ? "" : "s"} per booking.`;
  if (slots > v.maxSlots) return `This venue allows at most ${v.maxSlots} ${per}${v.maxSlots === 1 ? "" : "s"} per booking.`;
  if (isDate(date) && date > addDays(todayStr(now), v.maxAdvanceDays)) return `You can book up to ${v.maxAdvanceDays} days ahead.`;
  return null;
}

export async function loadVenue(db: Db, slug: string) {
  await expireStale(db);
  const [v] = await db.select().from(venues).where(eq(venues.slug, slug)).limit(1);
  if (!v || !v.published) return null;
  const [units, hrs, prices] = await Promise.all([
    db.select({ id: venueUnits.id, name: venueUnits.name }).from(venueUnits).where(eq(venueUnits.venueId, v.id)).orderBy(venueUnits.sortOrder),
    db.select().from(openingHours).where(eq(openingHours.venueId, v.id)),
    db.select().from(priceRules).where(eq(priceRules.venueId, v.id)),
  ]);
  const hours = new Map<number, Hours>(hrs.map((h) => [h.weekday, { opens: toMin(h.opensAt), closes: closeMin(h.closesAt) }]));
  const conv = (p: (typeof prices)[number]): PriceRule => ({ weekday: p.weekday, from: toMin(p.fromTime), to: closeMin(p.toTime), price: p.price });
  const rules: PriceRule[] = prices.filter((p) => !p.unitId).map(conv);
  const unitRules = new Map<string, PriceRule[]>();
  for (const p of prices) if (p.unitId) unitRules.set(p.unitId, [...(unitRules.get(p.unitId) ?? []), conv(p)]);
  return { v, units, hours, rules, unitRules };
}

// A hall with its own prices uses only those; otherwise the venue prices apply.
export const rulesFor = (ctx: { rules: PriceRule[]; unitRules: Map<string, PriceRule[]> }, unitId: string): PriceRule[] => ctx.unitRules.get(unitId) ?? ctx.rules;

async function loadSpans(db: Db, venueId: string, fromMs: number, toMs: number, excludeId?: string): Promise<Span[]> {
  const rows = await db
    .select({ unitId: bookings.unitId, startsAt: bookings.startsAt, endsAt: bookings.endsAt })
    .from(bookings)
    .where(and(eq(bookings.venueId, venueId), ne(bookings.status, "cancelled"), excludeId ? ne(bookings.id, excludeId) : undefined, lt(bookings.startsAt, new Date(toMs)), gt(bookings.endsAt, new Date(fromMs))));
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
  const ex = c.req.query("exclude") ?? "";
  const spans = await loadSpans(db, ctx.v.id, dayStartMs(first), dayStartMs(end), UUID.test(ex) ? ex : undefined);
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
  const spans = (await loadSpans(db, ctx.v.id, ds, ds + DAY_MS, UUID.test(c.req.query("exclude") ?? "") ? c.req.query("exclude") : undefined)).filter((s) => s.unitId === unit.id);
  const hours = ctx.hours.get(weekdayOf(date));
  c.header("cache-control", "no-store");
  return c.json({
    date, unitId: unit.id, slotMinutes: ctx.v.slotMinutes,
    open: hours ? { from: hours.opens, to: hours.closes } : null,
    slots: daySlots(date, hours, ctx.v.slotMinutes, spans, rulesFor(ctx, unit.id), Date.now()).map((s) => ({ start: s.start, state: s.state, price: s.price })),
  });
});

// Create a booking request (status awaiting_payment). Signed-in people book as their account; guests give name and phone.
booking.post("/api/bookings", async (c) => {
  const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  const body = (await c.req.json().catch(() => null)) as { slug?: string; unitId?: string; date?: string; start?: number; slots?: number; guestName?: string; guestPhone?: string } | null;
  if (!body || typeof body.slug !== "string" || typeof body.unitId !== "string" || typeof body.date !== "string") return c.json({ error: "Invalid request" }, 400);
  let guestName: string | null = null, guestPhone: string | null = null;
  if (!session) {
    guestName = String(body.guestName ?? "").trim().replace(/\s+/g, " ");
    guestPhone = String(body.guestPhone ?? "").replace(/[\s-]/g, "");
    if (guestName.length < 2 || guestName.length > 60) return c.json({ error: "Please enter your name." }, 400);
    if (!/^\+?\d{10,14}$/.test(guestPhone)) return c.json({ error: "Please enter a valid phone number." }, 400);
  }

  const db = createDb(c.env.DATABASE_URL);
  const ctx = await loadVenue(db, body.slug);
  if (!ctx) return c.json({ error: "Not found" }, 404);
  const unit = ctx.units.find((u) => u.id === body.unitId);
  if (!unit) return c.json({ error: "Unknown hall or pitch" }, 400);

  const check = checkBooking(body.date, Number(body.start), Number(body.slots), ctx.hours.get(isDate(body.date) ? weekdayOf(body.date) : -1), ctx.v.slotMinutes, rulesFor(ctx, unit.id), Date.now());
  if (!check.ok) return c.json({ error: check.error }, 400);
  const limit = limitError(ctx.v, body.date, Number(body.slots), Date.now());
  if (limit) return c.json({ error: limit }, 400);

  if (session) {
    const [{ n }] = await db.select({ n: count() }).from(bookings).where(and(eq(bookings.customerId, session.user.id), eq(bookings.status, "awaiting_payment"), gt(bookings.endsAt, new Date())));
    if (n >= MAX_OPEN_REQUESTS) return c.json({ error: `You have ${MAX_OPEN_REQUESTS} bookings waiting for payment. Pay one or wait for the venue to confirm.` }, 429);
  } // guests: no limit (owner decision 2026-12-26)

  try {
    const [row] = await db.insert(bookings).values({
      businessId: ctx.v.businessId, venueId: ctx.v.id, unitId: unit.id, customerId: session?.user.id ?? null, guestName, guestPhone,
      startsAt: check.startsAt, endsAt: check.endsAt, status: "awaiting_payment", price: check.price,
      expiresAt: new Date(Date.now() + ctx.v.paymentWindowMinutes * 60000),
    }).returning({ id: bookings.id, expiresAt: bookings.expiresAt });
    return c.json({ id: row.id, status: "awaiting_payment", price: check.price, expiresAt: row.expiresAt?.toISOString() ?? null, startsAt: check.startsAt.toISOString(), endsAt: check.endsAt.toISOString() }, 201);
  } catch (e) {
    if (pgCode(e) === "23P01") return c.json({ error: "Someone just booked that time. Please pick another." }, 409);
    throw e;
  }
});

// "My bookings". Signed in: every booking on the account. Guests send the ids this browser remembers and get only those not yet finished.
booking.post("/api/bookings/mine", async (c) => {
  const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  const body = (await c.req.json().catch(() => null)) as { ids?: unknown } | null;
  const ids = (Array.isArray(body?.ids) ? body!.ids : []).filter((x): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/i.test(x)).slice(0, 50);
  if (!session && ids.length === 0) return c.json({ bookings: [] });
  const db = createDb(c.env.DATABASE_URL);
  await expireStale(db);
  const guestPart = ids.length ? and(inArray(bookings.id, ids), gt(bookings.endsAt, new Date())) : undefined;
  const where = session ? (guestPart ? or(eq(bookings.customerId, session.user.id), guestPart) : eq(bookings.customerId, session.user.id)) : guestPart;
  const rows = await db
    .select({ id: bookings.id, venueName: venues.name, venueSlug: venues.slug, unitName: venueUnits.name, startsAt: bookings.startsAt, endsAt: bookings.endsAt, status: bookings.status, price: bookings.price, expiresAt: bookings.expiresAt, unitId: bookings.unitId, venuePhone: venues.phone, payment: venues.paymentInstructions })
    .from(bookings)
    .innerJoin(venues, eq(venues.id, bookings.venueId))
    .innerJoin(venueUnits, eq(venueUnits.id, bookings.unitId))
    .where(and(where, ne(bookings.status, "blocked")))
    .orderBy(desc(bookings.startsAt))
    .limit(100);
  c.header("cache-control", "no-store");
  return c.json({ bookings: rows.map((r) => ({ ...r, startsAt: r.startsAt.toISOString(), endsAt: r.endsAt.toISOString(), expiresAt: r.expiresAt?.toISOString() ?? null })) });
});

// A customer (or a guest holding the booking id) may cancel or move a booking while it is unpaid and inside its payment window.
async function editable(c: import("hono").Context<{ Bindings: Env }>, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { error: c.json({ error: "Not found" }, 404) } as const;
  const db = createDb(c.env.DATABASE_URL);
  await expireStale(db);
  const session = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  const [b] = await db.select().from(bookings).where(eq(bookings.id, id)).limit(1);
  if (!b || (b.customerId && b.customerId !== session?.user.id)) return { error: c.json({ error: "Not found" }, 404) } as const;
  if (b.status !== "awaiting_payment") return { error: c.json({ error: b.status === "confirmed" ? "This booking is confirmed. Contact the venue to change it." : "This booking is no longer active." }, 409) } as const;
  return { db, b } as const;
}

booking.post("/api/bookings/:id/cancel", async (c) => {
  const e = await editable(c, c.req.param("id"));
  if ("error" in e) return e.error;
  await e.db.update(bookings).set({ status: "cancelled" }).where(eq(bookings.id, e.b.id));
  return c.json({ ok: true });
});

booking.post("/api/bookings/:id/change", async (c) => {
  const e = await editable(c, c.req.param("id"));
  if ("error" in e) return e.error;
  const body = (await c.req.json().catch(() => null)) as { unitId?: string; date?: string; start?: number; slots?: number } | null;
  if (!body || typeof body.date !== "string" || typeof body.unitId !== "string") return c.json({ error: "Invalid request" }, 400);
  const [vr] = await e.db.select({ slug: venues.slug }).from(venues).where(eq(venues.id, e.b.venueId)).limit(1);
  const ctx = await loadVenue(e.db, vr.slug);
  const unit = ctx?.units.find((u) => u.id === body.unitId);
  if (!ctx || !unit) return c.json({ error: "Unknown hall or pitch" }, 400);
  const check = checkBooking(body.date, Number(body.start), Number(body.slots), ctx.hours.get(isDate(body.date) ? weekdayOf(body.date) : -1), ctx.v.slotMinutes, rulesFor(ctx, unit.id), Date.now());
  if (!check.ok) return c.json({ error: check.error }, 400);
  const limit = limitError(ctx.v, body.date, Number(body.slots), Date.now());
  if (limit) return c.json({ error: limit }, 400);
  try {
    await e.db.update(bookings).set({ unitId: unit.id, startsAt: check.startsAt, endsAt: check.endsAt, price: check.price }).where(eq(bookings.id, e.b.id));
  } catch (err) {
    if (pgCode(err) === "23P01") return c.json({ error: "Someone just booked that time. Please pick another." }, 409);
    throw err;
  }
  return c.json({ id: e.b.id, status: "awaiting_payment", price: check.price, expiresAt: e.b.expiresAt?.toISOString() ?? null });
});
