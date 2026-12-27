import { Hono } from "hono";
import type { Context } from "hono";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb, type Db } from "../db/client";
import { areas, bookings, businessMembers, businessRoles, invitations, openingHours, priceRules, user, venuePhotos, venues, venueUnits } from "../db/schema";
import { checkBooking, isDate, weekdayOf } from "../slots";
import { expireStale, loadVenue } from "./booking";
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
  const check = checkBooking(b.date, Number(b.start), Number(b.slots), ctx.hours.get(weekdayOf(b.date)), ctx.v.slotMinutes, ctx.rules, Date.now());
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
  const check = checkBooking(b.date, Number(b.start), Number(b.slots), ctx.hours.get(weekdayOf(b.date)), ctx.v.slotMinutes, ctx.rules, Date.now());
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

manage.get("/api/owner/venues/:slug/settings", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const rows = await a.db.select().from(priceRules).where(eq(priceRules.venueId, a.v.id));
  // Rows with the same time range and price are shown as one rule covering several days.
  const groups = new Map<string, { weekdays: number[] | null; from: string; to: string; price: number }>();
  for (const r of rows) {
    const key = `${r.fromTime}|${r.toTime}|${r.price}`;
    const g = groups.get(key) ?? { weekdays: [] as number[] | null, from: hhmm(r.fromTime), to: r.toTime.startsWith("23:59") ? "24:00" : hhmm(r.toTime), price: r.price };
    if (r.weekday === null) g.weekdays = null; else if (g.weekdays) g.weekdays.push(r.weekday);
    groups.set(key, g);
  }
  return c.json({
    name: a.v.name, slotMinutes: a.v.slotMinutes,
    paymentWindowMinutes: a.v.paymentWindowMinutes, minSlots: a.v.minSlots, maxSlots: a.v.maxSlots, maxAdvanceDays: a.v.maxAdvanceDays,
    rules: [...groups.values()],
  });
});

manage.put("/api/owner/venues/:slug/settings", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const b = (await c.req.json().catch(() => null)) as {
    paymentWindowMinutes?: number; minSlots?: number; maxSlots?: number; maxAdvanceDays?: number;
    rules?: { weekdays: number[] | null; from: string; to: string; price: number }[];
  } | null;
  if (!b) return c.json({ error: "Invalid request" }, 400);
  const int = (n: unknown, lo: number, hi: number) => Number.isInteger(n) && (n as number) >= lo && (n as number) <= hi;
  if (!int(b.paymentWindowMinutes, 15, 60 * 24 * 30)) return c.json({ error: "Payment window must be between 15 minutes and 30 days." }, 400);
  if (!int(b.minSlots, 1, 12) || !int(b.maxSlots, 1, 12) || b.minSlots! > b.maxSlots!) return c.json({ error: "Check the minimum and maximum booking length." }, 400);
  if (!int(b.maxAdvanceDays, 1, 365)) return c.json({ error: "Advance booking must be between 1 and 365 days." }, 400);
  const rules = Array.isArray(b.rules) ? b.rules : [];
  if (rules.length < 1 || rules.length > 12) return c.json({ error: "Add between 1 and 12 price rules." }, 400);
  const rows: { venueId: string; weekday: number | null; fromTime: string; toTime: string; price: number }[] = [];
  for (const r of rules) {
    const t = /^([01]\d|2[0-3]):[0-5]\d$/;
    if (!t.test(r.from) || !(t.test(r.to) || r.to === "24:00") || !int(r.price, 0, 1_000_000)) return c.json({ error: "Check the times and prices." }, 400);
    const toMin = (x: string) => (x === "24:00" ? 1440 : Number(x.slice(0, 2)) * 60 + Number(x.slice(3)));
    if (toMin(r.to) <= toMin(r.from)) return c.json({ error: "A rule must end after it starts." }, 400);
    const days = r.weekdays === null || !Array.isArray(r.weekdays) || r.weekdays.length === 0 || r.weekdays.length === 7 ? [null] : r.weekdays;
    for (const d of days) {
      if (d !== null && !int(d, 0, 6)) return c.json({ error: "Invalid day." }, 400);
      rows.push({ venueId: a.v.id, weekday: d, fromTime: r.from + ":00", toTime: r.to === "24:00" ? "23:59:59" : r.to + ":00", price: r.price });
    }
  }
  await a.db.update(venues).set({ paymentWindowMinutes: b.paymentWindowMinutes!, minSlots: b.minSlots!, maxSlots: b.maxSlots!, maxAdvanceDays: b.maxAdvanceDays!, updatedAt: new Date() }).where(eq(venues.id, a.v.id));
  await a.db.delete(priceRules).where(eq(priceRules.venueId, a.v.id));
  await a.db.insert(priceRules).values(rows);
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
    a.db.select({ id: venuePhotos.id }).from(venuePhotos).where(eq(venuePhotos.venueId, a.v.id)).orderBy(venuePhotos.sortOrder),
    a.db.select().from(areas).orderBy(areas.name),
  ]);
  const v = a.v;
  return c.json({
    slug: v.slug, name: v.name, type: v.type, areaId: v.areaId, address: v.address ?? "", phone: v.phone ?? "",
    description: v.description ?? "", pay: v.paymentInstructions ?? "", slotMinutes: v.slotMinutes, published: v.published,
    hours: Array.from({ length: 7 }, (_, d) => { const h = hours.find((x) => x.weekday === d); return { weekday: d, open: !!h, opens: h ? hhmm(h.opensAt) : "09:00", closes: h ? hhmm(h.closesAt) : "23:00" }; }),
    units: units.map((u) => ({ id: u.id, name: u.name })),
    photos: photos.map((p) => p.id),
    areas: areaList.map((x) => ({ id: x.id, name: x.name, city: x.city })),
  });
});

manage.put("/api/owner/venues/:slug/details", async (c) => {
  const a = await access(c, c.req.param("slug"));
  if ("error" in a) return a.error;
  if (!a.can("venue.edit")) return forbid(c);
  const b = await c.req.json<Record<string, any>>().catch(() => null);
  if (!b) return c.json({ error: "Bad request" }, 400);
  const name = String(b.name ?? "").trim().slice(0, 80);
  if (!name) return c.json({ error: "Enter a venue name" }, 400);
  const type = b.type === "ground" ? "ground" : "indoor";
  const slotMinutes = [60, 90, 120].includes(Number(b.slotMinutes)) ? Number(b.slotMinutes) : 60;
  const timeOk = (t: unknown) => /^\d{2}:\d{2}$/.test(String(t));
  const hrs = (Array.isArray(b.hours) ? b.hours : []) as { weekday: number; open: boolean; opens: string; closes: string }[];
  for (const h of hrs) if (h.open && (!timeOk(h.opens) || !timeOk(h.closes) || h.opens >= h.closes)) return c.json({ error: "Closing time must be after opening time" }, 400);
  const units = ((Array.isArray(b.units) ? b.units : []) as { id?: string; name: string }[]).map((u) => ({ id: u.id, name: String(u.name ?? "").trim().slice(0, 40) }));
  if (units.length < 1 || units.length > 12 || units.some((u) => !u.name)) return c.json({ error: "Add at least one hall or pitch, each with a name" }, 400);
  const keep = (Array.isArray(b.keepPhotos) ? b.keepPhotos : []) as string[];
  const add: string[] = [];
  for (const p of (Array.isArray(b.addPhotos) ? b.addPhotos : []).slice(0, 6)) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(p));
    if (!m || m[1].length > 300_000) return c.json({ error: "A photo is invalid or too large" }, 400);
    add.push(m[1]);
  }
  if (keep.length + add.length > 6) return c.json({ error: "Up to 6 photos" }, 400);
  const { db, v } = a;
  const [area] = await db.select().from(areas).where(eq(areas.id, String(b.areaId))).limit(1);
  if (!area) return c.json({ error: "Pick an area" }, 400);

  // Halls or pitches that were removed: only allowed when they have no bookings.
  const existing = await db.select().from(venueUnits).where(eq(venueUnits.venueId, v.id));
  const keepIds = new Set(units.filter((u) => u.id).map((u) => u.id));
  const removed = existing.filter((u) => !keepIds.has(u.id));
  if (removed.length) {
    const used = await db.select({ id: bookings.unitId }).from(bookings).where(inArray(bookings.unitId, removed.map((u) => u.id))).limit(1);
    if (used.length) return c.json({ error: "A hall or pitch with bookings can't be removed. Rename it instead." }, 409);
  }

  await db.update(venues).set({
    name, type, areaId: area.id, slotMinutes, published: b.published !== false,
    address: String(b.address ?? "").slice(0, 200) || null, phone: String(b.phone ?? "").slice(0, 30) || null,
    description: String(b.description ?? "").slice(0, 600) || null, paymentInstructions: String(b.pay ?? "").slice(0, 400) || null,
    updatedAt: new Date(),
  }).where(eq(venues.id, v.id));

  await db.delete(openingHours).where(eq(openingHours.venueId, v.id));
  const open = hrs.filter((h) => h.open && h.weekday >= 0 && h.weekday <= 6);
  if (open.length) await db.insert(openingHours).values(open.map((h) => ({ venueId: v.id, weekday: h.weekday, opensAt: h.opens + ":00", closesAt: h.closes + ":00" })));

  if (removed.length) await db.delete(venueUnits).where(inArray(venueUnits.id, removed.map((u) => u.id)));
  for (const [i, u] of units.entries()) {
    if (u.id && existing.some((e) => e.id === u.id)) await db.update(venueUnits).set({ name: u.name, sortOrder: i }).where(and(eq(venueUnits.id, u.id), eq(venueUnits.venueId, v.id)));
    else await db.insert(venueUnits).values({ businessId: v.businessId, venueId: v.id, name: u.name, sortOrder: i });
  }

  const photos = await db.select({ id: venuePhotos.id }).from(venuePhotos).where(eq(venuePhotos.venueId, v.id));
  const keepValid = keep.filter((id) => photos.some((p) => p.id === id));
  const drop = photos.filter((p) => !keepValid.includes(p.id));
  if (drop.length) await db.delete(venuePhotos).where(inArray(venuePhotos.id, drop.map((p) => p.id)));
  for (const [i, id] of keepValid.entries()) await db.update(venuePhotos).set({ sortOrder: i }).where(eq(venuePhotos.id, id));
  if (add.length) await db.insert(venuePhotos).values(add.map((data, i) => ({ businessId: v.businessId, venueId: v.id, dataBase64: data, sortOrder: keepValid.length + i })));
  return c.json({ ok: true });
});
