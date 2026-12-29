import { Hono } from "hono";
import type { Context } from "hono";
import { and, desc, eq, gte, inArray, isNull, lt, ne } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb, type Db } from "../db/client";
import { areas, bookings, businessMembers, businessRoles, invitations, openingHours, priceRules, user, venuePhotos, venues, venueUnits } from "../db/schema";
import { checkBooking, isDate, weekdayOf } from "../slots";
import { expireStale, loadVenue, rulesFor } from "./booking";
import { parseForm, saveChildren } from "../venueForm";
import { normalizeUsername } from "../username";
import type { Env } from "../index";

export const manage = new Hono<{ Bindings: Env }>();

export const PERMISSIONS = [
  { key: "bookings.view", label: "See bookings" },
  { key: "bookings.manage", label: "Confirm, cancel and block bookings" },
  { key: "venue.edit", label: "Edit venue details" },
  { key: "team.manage", label: "Invite people and manage roles" },
] as const;
const PERM_KEYS: Set<string> = new Set(PERMISSIONS.map((p) => p.key));

// Built-in role templates copied into every business.
export const DEFAULT_ROLES = [
  { name: "Owner", permissions: ["*"], isOwner: true },
  { name: "Manager", permissions: ["bookings.view", "bookings.manage", "venue.edit"], isOwner: false },
  { name: "Staff", permissions: ["bookings.view", "bookings.manage"], isOwner: false },
];

type Ctx = Context<{ Bindings: Env }>;

async function me(c: Ctx) {
  const s = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  return s ? (s.user as { id: string; name: string }) : null;
}

// Signed-in member of the venue's business, with their permissions.
async function access(c: Ctx, slug: string) {
  const u = await me(c);
  if (!u) return { error: c.json({ error: "Sign in first" }, 401) } as const;
  const db = createDb(c.env.DATABASE_URL);
  await expireStale(db);
  const [v] = await db.select().from(venues).where(eq(venues.slug, slug)).limit(1);
  if (!v) return { error: c.json({ error: "Not found" }, 404) } as const;
  const [m] = await db
    .select({ permissions: businessRoles.permissions, roleName: businessRoles.name, isOwner: businessRoles.isOwner })
    .from(businessMembers)
    .innerJoin(businessRoles, eq(businessRoles.id, businessMembers.roleId))
    .where(and(eq(businessMembers.userId, u.id), eq(businessMembers.businessId, v.businessId)))
    .limit(1);
  if (!m) return { error: c.json({ error: "You are not part of this venue's team" }, 403) } as const;
  const perms = new Set(m.permissions);
  const can = (p: string) => perms.has("*") || perms.has(p);
  return { db, u, v, m, can } as const;
}

const forbid = (c: Ctx) => c.json({ error: "Your role does not allow this" }, 403);

/* ---------- My venues ---------- */
manage.get("/api/owner/venues", async (c) => {
  const u = await me(c);
  if (!u) return c.json({ error: "Sign in first" }, 401);
  const db = createDb(c.env.DATABASE_URL);
  const rows = await db
    .select({ id: venues.id, name: venues.name, slug: venues.slug, type: venues.type, businessId: venues.businessId, role: businessRoles.name })
    .from(businessMembers)
    .innerJoin(businessRoles, eq(businessRoles.id, businessMembers.roleId))
    .innerJoin(venues, eq(venues.businessId, businessMembers.businessId))
    .where(eq(businessMembers.userId, u.id));
  const now = Date.now();
  const ids = rows.map((r) => r.id);
  const bks = ids.length
    ? await db.select({ venueId: bookings.venueId, status: bookings.status, price: bookings.price, endsAt: bookings.endsAt }).from(bookings).where(inArray(bookings.venueId, ids))
    : [];
  return c.json({
    venues: rows.map((r) => {
      const mine = bks.filter((b) => b.venueId === r.id);
      return {
        ...r,
        awaiting: mine.filter((b) => b.status === "awaiting_payment" && b.endsAt.getTime() > now).length,
        upcoming: mine.filter((b) => (b.status === "confirmed" || b.status === "awaiting_payment") && b.endsAt.getTime() > now).length,
      };
    }),
  });
});

/* ---------- Bookings dashboard ---------- */
manage.get("/api/owner/venues/:slug/bookings", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("bookings.view")) return forbid(c);
  const rows = await a.db
    .select({
      id: bookings.id, unit: venueUnits.name, unitId: bookings.unitId, expiresAt: bookings.expiresAt, startsAt: bookings.startsAt, endsAt: bookings.endsAt, status: bookings.status, price: bookings.price,
      userName: user.name, username: user.username, guestName: bookings.guestName, guestPhone: bookings.guestPhone, createdAt: bookings.createdAt,
    })
    .from(bookings)
    .innerJoin(venueUnits, eq(venueUnits.id, bookings.unitId))
    .leftJoin(user, eq(user.id, bookings.customerId))
    .where(eq(bookings.venueId, a.v.id))
    .orderBy(desc(bookings.startsAt))
    .limit(500);
  const real = rows.filter((r) => r.status === "confirmed" || r.status === "awaiting_payment");
  const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
  const stats = {
    totalBookings: rows.filter((r) => r.status === "confirmed").length,
    revenue: rows.filter((r) => r.status === "confirmed").reduce((n, r) => n + r.price, 0),
    monthRevenue: rows.filter((r) => r.status === "confirmed" && r.startsAt >= monthStart).reduce((n, r) => n + r.price, 0),
    awaiting: real.filter((r) => r.status === "awaiting_payment" && r.endsAt.getTime() > Date.now()).length,
  };
  c.header("cache-control", "no-store");
  return c.json({
    venue: { name: a.v.name, slug: a.v.slug, slotMinutes: a.v.slotMinutes },
    role: a.m.roleName,
    can: { manage: a.can("bookings.manage"), team: a.can("team.manage"), edit: a.can("venue.edit") },
    stats,
    bookings: rows.map((r) => ({
      id: r.id, unit: r.unit, unitId: r.unitId, expiresAt: r.expiresAt?.toISOString() ?? null, startsAt: r.startsAt.toISOString(), endsAt: r.endsAt.toISOString(), status: r.status, price: r.price,
      customer: r.status === "blocked" ? null : { name: r.userName ?? r.guestName ?? "Guest", username: r.username ?? null, phone: r.guestPhone ?? null },
    })),
  });
});

manage.post("/api/owner/venues/:slug/bookings/:id", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("bookings.manage")) return forbid(c);
  const body = (await c.req.json().catch(() => null)) as { status?: string } | null;
  if (!body || !["confirmed", "cancelled", "awaiting_payment"].includes(String(body.status))) return c.json({ error: "Invalid status" }, 400);
  const status = body.status as "confirmed" | "cancelled" | "awaiting_payment";
  const [row] = await a.db.select().from(bookings).where(and(eq(bookings.id, c.req.param("id")), eq(bookings.venueId, a.v.id))).limit(1);
  if (!row) return c.json({ error: "Not found" }, 404);
  if (row.status === "blocked" && status !== "cancelled") return c.json({ error: "Invalid status" }, 400);
  try {
    await a.db.update(bookings).set({ status, confirmedAt: status === "confirmed" ? new Date() : null, ...(status === "awaiting_payment" ? { expiresAt: new Date(Date.now() + a.v.paymentWindowMinutes * 60000) } : {}) }).where(eq(bookings.id, row.id));
  } catch {
    return c.json({ error: "That time is already taken by another booking." }, 409);
  }
  return c.json({ ok: true });
});

// Owner or staff: move a booking to another time or hall/pitch, at any time.
manage.post("/api/owner/venues/:slug/bookings/:id/move", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("bookings.manage")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as { unitId?: string; date?: string; start?: number; slots?: number } | null;
  if (!b || typeof b.unitId !== "string" || typeof b.date !== "string" || !isDate(b.date)) return c.json({ error: "Invalid request" }, 400);
  const [row] = await a.db.select().from(bookings).where(and(eq(bookings.id, c.req.param("id")), eq(bookings.venueId, a.v.id))).limit(1);
  if (!row || row.status === "cancelled") return c.json({ error: "Not found" }, 404);
  const ctx = await loadVenue(a.db, a.v.slug);
  const unit = ctx?.units.find((u) => u.id === b.unitId);
  if (!ctx || !unit) return c.json({ error: "Unknown hall or pitch" }, 400);
  const check = checkBooking(b.date, Number(b.start), Number(b.slots), ctx.hours.get(weekdayOf(b.date)), ctx.v.slotMinutes, rulesFor(ctx, unit.id), Date.now());
  if (!check.ok) return c.json({ error: check.error }, 400);
  try {
    await a.db.update(bookings).set({ unitId: unit.id, startsAt: check.startsAt, endsAt: check.endsAt, ...(row.status === "awaiting_payment" ? { price: check.price } : {}) }).where(eq(bookings.id, row.id));
  } catch (e) {
    const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
    if (code === "23P01") return c.json({ error: "That time is already booked." }, 409);
    throw e;
  }
  return c.json({ ok: true });
});

// Owner or staff: change how long this one unpaid booking is held (minutes from now; null = no expiry).
manage.post("/api/owner/venues/:slug/bookings/:id/expiry", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("bookings.manage")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as { minutes?: number | null } | null;
  const minutes = b?.minutes;
  if (minutes !== null && !(Number.isInteger(minutes) && minutes! > 0 && minutes! <= 60 * 24 * 30)) return c.json({ error: "Invalid time" }, 400);
  const [row] = await a.db.select().from(bookings).where(and(eq(bookings.id, c.req.param("id")), eq(bookings.venueId, a.v.id))).limit(1);
  if (!row || row.status !== "awaiting_payment") return c.json({ error: "Only unpaid bookings have a payment window." }, 409);
  await a.db.update(bookings).set({ expiresAt: minutes === null ? null : new Date(Date.now() + minutes! * 60000) }).where(eq(bookings.id, row.id));
  return c.json({ ok: true });
});

manage.post("/api/owner/venues/:slug/block", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("bookings.manage")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as { unitId?: string; date?: string; start?: number; slots?: number } | null;
  if (!b || typeof b.unitId !== "string" || typeof b.date !== "string" || !isDate(b.date)) return c.json({ error: "Invalid request" }, 400);
  const ctx = await loadVenue(a.db, a.v.slug);
  const unit = ctx?.units.find((u) => u.id === b.unitId);
  if (!ctx || !unit) return c.json({ error: "Unknown hall or pitch" }, 400);
  const check = checkBooking(b.date, Number(b.start), Number(b.slots), ctx.hours.get(weekdayOf(b.date)), ctx.v.slotMinutes, rulesFor(ctx, unit.id), Date.now());
  if (!check.ok) return c.json({ error: check.error }, 400);
  try {
    await a.db.insert(bookings).values({ businessId: a.v.businessId, venueId: a.v.id, unitId: unit.id, customerId: null, startsAt: check.startsAt, endsAt: check.endsAt, status: "blocked", price: 0 });
  } catch (e) {
    const code = (e as { code?: string; cause?: { code?: string } })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
    if (code === "23P01") return c.json({ error: "That time is already booked." }, 409);
    throw e;
  }
  return c.json({ ok: true }, 201);
});

/* ---------- Team: members, roles, invitations ---------- */
manage.get("/api/owner/venues/:slug/team", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("team.manage")) return forbid(c);
  const bid = a.v.businessId;
  const [members, roles, pending] = await Promise.all([
    a.db.select({ userId: user.id, name: user.name, username: user.username, roleId: businessRoles.id, role: businessRoles.name, isOwner: businessRoles.isOwner })
      .from(businessMembers).innerJoin(user, eq(user.id, businessMembers.userId)).innerJoin(businessRoles, eq(businessRoles.id, businessMembers.roleId)).where(eq(businessMembers.businessId, bid)),
    a.db.select().from(businessRoles).where(eq(businessRoles.businessId, bid)).orderBy(businessRoles.createdAt),
    a.db.select({ id: invitations.id, username: user.username, name: user.name, role: businessRoles.name })
      .from(invitations).innerJoin(user, eq(user.id, invitations.invitedUserId)).innerJoin(businessRoles, eq(businessRoles.id, invitations.roleId))
      .where(and(eq(invitations.businessId, bid), eq(invitations.status, "pending"))),
  ]);
  return c.json({ me: a.u.id, permissions: PERMISSIONS, members, roles: roles.map((r) => ({ id: r.id, name: r.name, permissions: r.permissions, isOwner: r.isOwner })), pending });
});

manage.post("/api/owner/venues/:slug/invite", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("team.manage")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as { username?: unknown; roleId?: unknown } | null;
  const uname = normalizeUsername(b?.username);
  const [target] = await a.db.select({ id: user.id }).from(user).where(eq(user.username, uname)).limit(1);
  if (!target) return c.json({ error: `No one has the username @${uname}.` }, 404);
  const [role] = await a.db.select().from(businessRoles).where(and(eq(businessRoles.id, String(b?.roleId)), eq(businessRoles.businessId, a.v.businessId))).limit(1);
  if (!role) return c.json({ error: "Choose a role." }, 400);
  if (role.isOwner) return c.json({ error: "The Owner role can't be given by invitation." }, 400);
  const [already] = await a.db.select().from(businessMembers).where(and(eq(businessMembers.businessId, a.v.businessId), eq(businessMembers.userId, target.id))).limit(1);
  if (already) return c.json({ error: `@${uname} is already on the team.` }, 409);
  const [dup] = await a.db.select().from(invitations).where(and(eq(invitations.businessId, a.v.businessId), eq(invitations.invitedUserId, target.id), eq(invitations.status, "pending"))).limit(1);
  if (dup) return c.json({ error: `@${uname} already has a pending invitation.` }, 409);
  await a.db.insert(invitations).values({ businessId: a.v.businessId, invitedUserId: target.id, roleId: role.id, invitedBy: a.u.id });
  return c.json({ ok: true }, 201);
});

manage.delete("/api/owner/venues/:slug/invite/:id", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("team.manage")) return forbid(c);
  await a.db.delete(invitations).where(and(eq(invitations.id, c.req.param("id")), eq(invitations.businessId, a.v.businessId)));
  return c.json({ ok: true });
});

manage.post("/api/owner/venues/:slug/members/:userId", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("team.manage")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as { roleId?: unknown } | null;
  const uid = c.req.param("userId");
  const [role] = await a.db.select().from(businessRoles).where(and(eq(businessRoles.id, String(b?.roleId)), eq(businessRoles.businessId, a.v.businessId))).limit(1);
  if (!role || role.isOwner) return c.json({ error: "Choose a role." }, 400);
  const [cur] = await a.db.select({ isOwner: businessRoles.isOwner }).from(businessMembers).innerJoin(businessRoles, eq(businessRoles.id, businessMembers.roleId)).where(and(eq(businessMembers.businessId, a.v.businessId), eq(businessMembers.userId, uid))).limit(1);
  if (!cur) return c.json({ error: "Not found" }, 404);
  if (cur.isOwner) return c.json({ error: "The owner's role can't be changed." }, 400);
  await a.db.update(businessMembers).set({ roleId: role.id }).where(and(eq(businessMembers.businessId, a.v.businessId), eq(businessMembers.userId, uid)));
  return c.json({ ok: true });
});

manage.delete("/api/owner/venues/:slug/members/:userId", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  const uid = c.req.param("userId");
  if (uid !== a.u.id && !a.can("team.manage")) return forbid(c); // anyone may leave; removing others needs team.manage
  const [cur] = await a.db.select({ isOwner: businessRoles.isOwner }).from(businessMembers).innerJoin(businessRoles, eq(businessRoles.id, businessMembers.roleId)).where(and(eq(businessMembers.businessId, a.v.businessId), eq(businessMembers.userId, uid))).limit(1);
  if (!cur) return c.json({ error: "Not found" }, 404);
  if (cur.isOwner) return c.json({ error: "The owner can't be removed." }, 400);
  await a.db.delete(businessMembers).where(and(eq(businessMembers.businessId, a.v.businessId), eq(businessMembers.userId, uid)));
  return c.json({ ok: true });
});

const cleanPerms = (p: unknown) => (Array.isArray(p) ? [...new Set(p.filter((x): x is string => typeof x === "string" && PERM_KEYS.has(x)))] : []);

manage.post("/api/owner/venues/:slug/roles", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("team.manage")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as { name?: unknown; permissions?: unknown } | null;
  const name = String(b?.name ?? "").trim().slice(0, 30);
  if (name.length < 2) return c.json({ error: "Give the role a name." }, 400);
  const [row] = await a.db.insert(businessRoles).values({ businessId: a.v.businessId, name, permissions: cleanPerms(b?.permissions), isOwner: false }).returning();
  return c.json({ id: row.id }, 201);
});

manage.put("/api/owner/venues/:slug/roles/:id", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("team.manage")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as { name?: unknown; permissions?: unknown } | null;
  const [role] = await a.db.select().from(businessRoles).where(and(eq(businessRoles.id, c.req.param("id")), eq(businessRoles.businessId, a.v.businessId))).limit(1);
  if (!role) return c.json({ error: "Not found" }, 404);
  if (role.isOwner) return c.json({ error: "The Owner role can't be edited." }, 400);
  const name = String(b?.name ?? role.name).trim().slice(0, 30);
  if (name.length < 2) return c.json({ error: "Give the role a name." }, 400);
  await a.db.update(businessRoles).set({ name, permissions: cleanPerms(b?.permissions) }).where(eq(businessRoles.id, role.id));
  return c.json({ ok: true });
});

manage.delete("/api/owner/venues/:slug/roles/:id", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("team.manage")) return forbid(c);
  const id = c.req.param("id");
  const [role] = await a.db.select().from(businessRoles).where(and(eq(businessRoles.id, id), eq(businessRoles.businessId, a.v.businessId))).limit(1);
  if (!role) return c.json({ error: "Not found" }, 404);
  if (role.isOwner) return c.json({ error: "The Owner role can't be removed." }, 400);
  const [used] = await a.db.select({ u: businessMembers.userId }).from(businessMembers).where(eq(businessMembers.roleId, id)).limit(1);
  const [inv] = await a.db.select({ i: invitations.id }).from(invitations).where(and(eq(invitations.roleId, id), eq(invitations.status, "pending"))).limit(1);
  if (used || inv) return c.json({ error: "Someone still has this role. Move them to another role first." }, 409);
  await a.db.delete(businessRoles).where(eq(businessRoles.id, id));
  return c.json({ ok: true });
});

/* ---------- Invitations for the signed-in person ---------- */
manage.get("/api/invitations", async (c) => {
  const u = await me(c);
  if (!u) return c.json({ invitations: [] });
  const db = createDb(c.env.DATABASE_URL);
  const rows = await db
    .select({ id: invitations.id, venueName: venues.name, role: businessRoles.name, by: user.name })
    .from(invitations)
    .innerJoin(businessRoles, eq(businessRoles.id, invitations.roleId))
    .innerJoin(user, eq(user.id, invitations.invitedBy))
    .innerJoin(venues, eq(venues.businessId, invitations.businessId))
    .where(and(eq(invitations.invitedUserId, u.id), eq(invitations.status, "pending")));
  const seen = new Set<string>();
  return c.json({ invitations: rows.filter((r) => (seen.has(r.id) ? false : (seen.add(r.id), true))) });
});

manage.post("/api/invitations/:id/:action", async (c) => {
  const u = await me(c);
  if (!u) return c.json({ error: "Sign in first" }, 401);
  const action = c.req.param("action");
  if (action !== "accept" && action !== "decline") return c.json({ error: "Invalid" }, 400);
  const db = createDb(c.env.DATABASE_URL);
  const [inv] = await db.select().from(invitations).where(and(eq(invitations.id, c.req.param("id")), eq(invitations.invitedUserId, u.id), eq(invitations.status, "pending"))).limit(1);
  if (!inv) return c.json({ error: "Not found" }, 404);
  if (action === "accept") {
    await db.insert(businessMembers).values({ businessId: inv.businessId, userId: u.id, role: "staff", roleId: inv.roleId }).onConflictDoNothing();
  }
  await db.update(invitations).set({ status: action === "accept" ? "accepted" : "declined" }).where(eq(invitations.id, inv.id));
  return c.json({ ok: true });
});

/* ---------- Venue settings: booking rules and pricing ---------- */
const hhmm = (t: string) => t.slice(0, 5);
type RuleIn = { weekdays: number[] | null; from: string; to: string; price: number };

// Rows with the same time range and price are shown as one rule covering several days.
function groupRules(rows: { weekday: number | null; fromTime: string; toTime: string; price: number }[]): RuleIn[] {
  const groups = new Map<string, RuleIn>();
  for (const r of rows) {
    const key = `${r.fromTime}|${r.toTime}|${r.price}`;
    const g = groups.get(key) ?? { weekdays: [] as number[] | null, from: hhmm(r.fromTime), to: r.toTime.startsWith("23:59") ? "24:00" : hhmm(r.toTime), price: r.price };
    if (r.weekday === null) g.weekdays = null; else if (g.weekdays) g.weekdays.push(r.weekday);
    groups.set(key, g);
  }
  return [...groups.values()];
}

manage.get("/api/owner/venues/:slug/settings", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const [rows, units] = await Promise.all([
    a.db.select().from(priceRules).where(eq(priceRules.venueId, a.v.id)),
    a.db.select({ id: venueUnits.id, name: venueUnits.name }).from(venueUnits).where(eq(venueUnits.venueId, a.v.id)).orderBy(venueUnits.sortOrder),
  ]);
  const unitRules: Record<string, RuleIn[] | null> = {};
  for (const u of units) { const own = rows.filter((r) => r.unitId === u.id); unitRules[u.id] = own.length ? groupRules(own) : null; }
  return c.json({
    name: a.v.name, slotMinutes: a.v.slotMinutes,
    paymentWindowMinutes: a.v.paymentWindowMinutes, minSlots: a.v.minSlots, maxSlots: a.v.maxSlots, maxAdvanceDays: a.v.maxAdvanceDays,
    rules: groupRules(rows.filter((r) => !r.unitId)), units, unitRules,
  });
});

manage.put("/api/owner/venues/:slug/settings", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as {
    paymentWindowMinutes?: number; minSlots?: number; maxSlots?: number; maxAdvanceDays?: number;
    rules?: RuleIn[]; unitRules?: Record<string, RuleIn[] | null>;
  } | null;
  if (!b) return c.json({ error: "Invalid request" }, 400);
  const int = (n: unknown, lo: number, hi: number) => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
  if (!int(b.paymentWindowMinutes, 15, 60 * 24 * 30)) return c.json({ error: "Payment window must be between 15 minutes and 30 days." }, 400);
  if (!int(b.maxSlots, 1, 12)) return c.json({ error: "Check the longest booking length." }, 400);
  if (!int(b.maxAdvanceDays, 1, 365)) return c.json({ error: "Advance booking must be between 1 and 365 days." }, 400);

  const units = await a.db.select({ id: venueUnits.id }).from(venueUnits).where(eq(venueUnits.venueId, a.v.id));
  const rows: { venueId: string; unitId: string | null; weekday: number | null; fromTime: string; toTime: string; price: number }[] = [];
  const build = (rules: RuleIn[], unitId: string | null): string | null => {
    if (rules.length < 1 || rules.length > 12) return "Add between 1 and 12 price rules.";
    for (const r of rules) {
      const t = /^([01]\d|2[0-3]):[0-5]\d$/;
      if (!t.test(r.from) || !(t.test(r.to) || r.to === "24:00") || !int(r.price, 0, 1_000_000)) return "Check the times and prices.";
      const toMin = (x: string) => (x === "24:00" ? 1440 : Number(x.slice(0, 2)) * 60 + Number(x.slice(3)));
      if (toMin(r.to) <= toMin(r.from)) return "A rule must end after it starts.";
      const days = r.weekdays === null || !Array.isArray(r.weekdays) || r.weekdays.length === 0 || r.weekdays.length === 7 ? [null] : r.weekdays;
      for (const d of days) {
        if (d !== null && !int(d, 0, 6)) return "Invalid day.";
        rows.push({ venueId: a.v.id, unitId, weekday: d, fromTime: r.from + ":00", toTime: r.to === "24:00" ? "23:59:59" : r.to + ":00", price: r.price });
      }
    }
    return null;
  };
  const e0 = build(Array.isArray(b.rules) ? b.rules : [], null);
  if (e0) return c.json({ error: e0 }, 400);
  for (const u of units) {
    const own = b.unitRules?.[u.id];
    if (Array.isArray(own)) { const e = build(own, u.id); if (e) return c.json({ error: e }, 400); }
  }
  await a.db.update(venues).set({ paymentWindowMinutes: b.paymentWindowMinutes!, minSlots: 1, maxSlots: b.maxSlots!, maxAdvanceDays: b.maxAdvanceDays!, updatedAt: new Date() }).where(eq(venues.id, a.v.id));
  await a.db.delete(priceRules).where(eq(priceRules.venueId, a.v.id));
  await a.db.insert(priceRules).values(rows);
  return c.json({ ok: true });
});

/* ---------- Venue site: public page customization ---------- */
manage.get("/api/owner/venues/:slug/site", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const site = (a.v.site ?? {}) as Record<string, any>;
  const photos = await a.db.select({ id: venuePhotos.id }).from(venuePhotos).where(and(eq(venuePhotos.venueId, a.v.id), isNull(venuePhotos.unitId))).orderBy(venuePhotos.sortOrder);
  return c.json({
    name: a.v.name, slug: a.v.slug,
    tagline: site.tagline ?? "", coverPhotoId: site.coverPhotoId ?? null, logoPhotoId: site.logoPhotoId ?? null,
    banner: { on: !!site.banner?.on, text: site.banner?.text ?? "" },
    links: { instagram: "", facebook: "", website: "", ...(site.links ?? {}) },
    sections: { about: true, halls: true, gallery: true, prices: true, contact: true, hours: true, ...(site.sections ?? {}) },
    photos: photos.map((p) => p.id).filter((id) => id !== site.logoPhotoId),
  });
});

manage.put("/api/owner/venues/:slug/site", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const b = await c.req.json<Record<string, any>>().catch(() => null);
  if (!b) return c.json({ error: "Invalid request" }, 400);
  const prev = (a.v.site ?? {}) as Record<string, any>;
  const url = (u: unknown) => { const x = String(u ?? "").trim().slice(0, 200); return !x || /^https?:\/\/[^\s]+$/i.test(x) ? x : null; };
  const links = { instagram: url(b.links?.instagram), facebook: url(b.links?.facebook), website: url(b.links?.website) };
  if (Object.values(links).some((x) => x === null)) return c.json({ error: "Links must start with http:// or https://" }, 400);
  const S = ["about", "halls", "gallery", "prices", "contact", "hours"];
  const sections = Object.fromEntries(S.map((k) => [k, b.sections?.[k] !== false]));
  let logoPhotoId: string | null = prev.logoPhotoId ?? null;
  if (b.removeLogo && logoPhotoId) { await a.db.delete(venuePhotos).where(eq(venuePhotos.id, logoPhotoId)); logoPhotoId = null; }
  if (typeof b.newLogo === "string" && b.newLogo) {
    const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(b.newLogo);
    if (!m || m[2].length > 120_000) return c.json({ error: "Logo is invalid or too large." }, 400);
    if (logoPhotoId) await a.db.delete(venuePhotos).where(eq(venuePhotos.id, logoPhotoId));
    const [row] = await a.db.insert(venuePhotos).values({ businessId: a.v.businessId, venueId: a.v.id, contentType: `image/${m[1]}`, dataBase64: m[2], sortOrder: 999 }).returning({ id: venuePhotos.id });
    logoPhotoId = row.id;
  }
  let coverPhotoId: string | null = null;
  if (typeof b.coverPhotoId === "string") {
    const [ok] = await a.db.select({ id: venuePhotos.id }).from(venuePhotos).where(and(eq(venuePhotos.id, b.coverPhotoId), eq(venuePhotos.venueId, a.v.id), isNull(venuePhotos.unitId))).limit(1);
    coverPhotoId = ok?.id ?? null;
  }
  const site = {
    tagline: String(b.tagline ?? "").trim().slice(0, 100), coverPhotoId, logoPhotoId,
    banner: { on: !!b.banner?.on, text: String(b.banner?.text ?? "").trim().slice(0, 160) }, links, sections,
  };
  await a.db.update(venues).set({ site, updatedAt: new Date() }).where(eq(venues.id, a.v.id));
  return c.json({ ok: true });
});


/* ---------- Edit venue details ---------- */
manage.get("/api/owner/venues/:slug/details", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const [hours, units, photos, areaList] = await Promise.all([
    a.db.select().from(openingHours).where(eq(openingHours.venueId, a.v.id)),
    a.db.select().from(venueUnits).where(eq(venueUnits.venueId, a.v.id)).orderBy(venueUnits.sortOrder),
    a.db.select({ id: venuePhotos.id, unitId: venuePhotos.unitId }).from(venuePhotos).where(eq(venuePhotos.venueId, a.v.id)).orderBy(venuePhotos.sortOrder),
    a.db.select().from(areas).orderBy(areas.name),
  ]);
  const v = a.v;
  const logo = ((v.site ?? {}) as { logoPhotoId?: string }).logoPhotoId;
  return c.json({
    slug: v.slug, name: v.name, type: v.type, areaId: v.areaId, address: v.address ?? "", phone: v.phone ?? "",
    description: v.description ?? "", pay: v.paymentInstructions ?? "", slotMinutes: v.slotMinutes, published: v.published,
    hours: Array.from({ length: 7 }, (_, d) => { const h = hours.find((x) => x.weekday === d); return { weekday: d, open: !!h, opens: h ? hhmm(h.opensAt) : "09:00", closes: h ? hhmm(h.closesAt) : "23:00" }; }),
    units: units.map((u) => ({ id: u.id, name: u.name, description: u.description ?? "", facilities: u.facilities, keepPhotos: photos.filter((p) => p.unitId === u.id).map((p) => p.id), addPhotos: [] })),
    photos: photos.filter((p) => !p.unitId && p.id !== logo).map((p) => p.id),
    areas: areaList.map((x) => ({ id: x.id, name: x.name, city: x.city })),
  });
});

manage.put("/api/owner/venues/:slug/details", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const b = await c.req.json<Record<string, any>>().catch(() => null);
  if (!b) return c.json({ error: "Bad request" }, 400);
  const parsed = parseForm(b);
  if ("error" in parsed) return c.json({ error: parsed.error }, 400);
  const d = parsed.data;
  const [area] = await a.db.select().from(areas).where(eq(areas.id, d.areaId)).limit(1);
  if (!area) return c.json({ error: "Pick an area" }, 400);
  const err = await saveChildren(a.db, a.v, d);
  if (err) return c.json({ error: err }, 409);
  await a.db.update(venues).set({
    name: d.name, type: d.type, areaId: area.id, slotMinutes: d.slotMinutes, published: d.published,
    address: d.address || null, phone: d.phone, description: d.description || null, paymentInstructions: d.pay || null, updatedAt: new Date(),
  }).where(eq(venues.id, a.v.id));
  return c.json({ ok: true });
});

/* ---------- Insights: numbers behind the dashboard charts ---------- */
const KHI = 5 * 3600e3; // venue time is Asia/Karachi (UTC+5, no daylight saving)
manage.get("/api/owner/venues/:slug/insights", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("bookings.view")) return forbid(c);
  const days = [7, 30, 90].includes(Number(c.req.query("days"))) ? Number(c.req.query("days")) : 30;
  const dayStart = (ms: number) => Math.floor((ms + KHI) / 86400e3) * 86400e3 - KHI; // 00:00 Karachi
  const today = dayStart(Date.now());
  const from = today - (days - 1) * 86400e3;
  const to = today + 86400e3;
  const rows = await a.db.select({ unitId: bookings.unitId, startsAt: bookings.startsAt, status: bookings.status, price: bookings.price })
    .from(bookings).where(and(eq(bookings.venueId, a.v.id), gte(bookings.startsAt, new Date(from)), lt(bookings.startsAt, new Date(to))));
  const units = await a.db.select({ id: venueUnits.id, name: venueUnits.name }).from(venueUnits).where(eq(venueUnits.venueId, a.v.id)).orderBy(venueUnits.sortOrder);
  const iso = (ms: number) => new Date(ms + KHI).toISOString().slice(0, 10);
  const series = Array.from({ length: days }, (_, i) => ({ d: iso(from + i * 86400e3), bookings: 0, revenue: 0 }));
  const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const halls = new Map(units.map((u) => [u.id, { name: u.name, bookings: 0, revenue: 0 }]));
  const status = { confirmed: 0, awaiting: 0, cancelled: 0 };
  let revenue = 0, awaitingValue = 0;
  for (const r of rows) {
    if (r.status === "blocked") continue;
    if (r.status === "cancelled") { status.cancelled++; continue; }
    const t = r.startsAt.getTime();
    const day = series[Math.floor((dayStart(t) - from) / 86400e3)];
    const local = new Date(t + KHI);
    day.bookings++;
    heat[local.getUTCDay()][local.getUTCHours()]++;
    const h = halls.get(r.unitId);
    if (h) h.bookings++;
    if (r.status === "confirmed") { status.confirmed++; revenue += r.price; day.revenue += r.price; if (h) h.revenue += r.price; }
    else { status.awaiting++; awaitingValue += r.price; }
  }
  const count = status.confirmed + status.awaiting;
  const oh = await a.db.select({ o: openingHours.opensAt, c: openingHours.closesAt }).from(openingHours).where(eq(openingHours.venueId, a.v.id));
  const hh = (t: string) => Number(t.slice(0, 2)) + (Number(t.slice(3, 5)) > 0 && !t.startsWith("23:59") ? 1 : 0);
  let hFrom = oh.length ? Math.min(...oh.map((x) => Number(x.o.slice(0, 2)))) : 8;
  let hTo = oh.length ? Math.max(...oh.map((x) => (x.c.startsWith("23:59") ? 24 : hh(x.c)))) - 1 : 22;
  for (const r of heat) r.forEach((v, h) => { if (v) { hFrom = Math.min(hFrom, h); hTo = Math.max(hTo, h); } });
  return c.json({
    days, series, heat, openHours: { from: hFrom, to: Math.max(hFrom, Math.min(23, hTo)) }, halls: [...halls.values()], status,
    totals: { revenue, bookings: count, avg: status.confirmed ? Math.round(revenue / status.confirmed) : 0, awaitingValue, cancelled: status.cancelled },
  });
});
