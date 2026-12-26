import { Hono } from "hono";
import { and, eq } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb } from "../db/client";
import {
  areas, businessMembers, businessRoles, businesses, categories, openingHours, priceRules,
  venuePhotos, venues, venueUnits,
} from "../db/schema";
import { esc, layout, slugify } from "../ui";
import { DEFAULT_ROLES } from "./manage";
import type { Env } from "../index";

const RESERVED = new Set(["www", "admin", "dashboard", "api"]);
export const owner = new Hono<{ Bindings: Env }>();

async function currentUser(env: Env, req: Request) {
  const s = await createAuth(env).api.getSession({ headers: req.headers });
  return s ? (s.user as { id: string; name: string; role?: string }) : null;
}

owner.post("/owner/venues", async (c) => {
  const u = await currentUser(c.env, c.req.raw);
  if (!u) return c.json({ error: "Sign in first" }, 401);
  const b = await c.req.json<Record<string, any>>().catch(() => null);
  if (!b) return c.json({ error: "Bad request" }, 400);

  const name = String(b.name ?? "").trim().slice(0, 80);
  const type = b.type === "ground" ? "ground" : "indoor";
  const slotMinutes = [60, 90, 120].includes(Number(b.slotMinutes)) ? Number(b.slotMinutes) : 60;
  const price = Math.max(0, Math.min(1_000_000, Math.floor(Number(b.price) || 0)));
  const unitCount = Math.max(1, Math.min(6, Math.floor(Number(b.units) || 1)));
  const timeOk = (t: unknown) => /^\d{2}:\d{2}$/.test(String(t));
  if (!name || !timeOk(b.opens) || !timeOk(b.closes) || String(b.opens) >= String(b.closes))
    return c.json({ error: "Enter a name and opening hours (closing time after opening time)" }, 400);
  const photos = (Array.isArray(b.photos) ? b.photos : []).slice(0, 6) as string[];
  const parsed: string[] = [];
  for (const p of photos) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(p));
    if (!m || m[1].length > 300_000) return c.json({ error: "A photo is invalid or too large" }, 400);
    parsed.push(m[1]);
  }

  const db = createDb(c.env.DATABASE_URL);
  const [area] = await db.select().from(areas).where(eq(areas.id, String(b.areaId))).limit(1);
  const [cat] = await db.select().from(categories).where(eq(categories.slug, "cricket")).limit(1);
  if (!area || !cat) return c.json({ error: "Pick an area" }, 400);

  // Reuse the owner's business or create one (subdomain = slug of the venue name, unique).
  let [m] = await db.select().from(businessMembers).where(eq(businessMembers.userId, u.id)).limit(1);
  let businessId = m?.businessId;
  if (!businessId) {
    let sub = slugify(name);
    if (RESERVED.has(sub)) sub += "-venue";
    const taken = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.subdomain, sub)).limit(1);
    if (taken.length) sub += "-" + crypto.randomUUID().slice(0, 4);
    const [biz] = await db.insert(businesses).values({ name, subdomain: sub, status: "active" }).returning();
    businessId = biz.id;
    const roles = await db.insert(businessRoles).values(DEFAULT_ROLES.map((r) => ({ businessId: biz.id, ...r }))).returning();
    await db.insert(businessMembers).values({ businessId, userId: u.id, role: "owner", roleId: roles.find((r) => r.isOwner)!.id });
  }

  let slug = slugify(name);
  const dup = await db.select({ id: venues.id }).from(venues).where(eq(venues.slug, slug)).limit(1);
  if (dup.length) slug += "-" + crypto.randomUUID().slice(0, 4);

  const [v] = await db.insert(venues).values({
    businessId, areaId: area.id, categoryId: cat.id, name, slug, type, slotMinutes,
    description: String(b.description ?? "").slice(0, 600) || null,
    address: String(b.address ?? "").slice(0, 200) || null,
    phone: String(b.phone ?? "").slice(0, 30) || null,
    paymentInstructions: String(b.pay ?? "").slice(0, 400) || null,
  }).returning();

  await db.insert(venueUnits).values(
    Array.from({ length: unitCount }, (_, i) => ({
      businessId: businessId!, venueId: v.id, name: `${type === "indoor" ? "Hall" : "Pitch"} ${i + 1}`, sortOrder: i,
    })),
  );
  await db.insert(openingHours).values(
    Array.from({ length: 7 }, (_, d) => ({ venueId: v.id, weekday: d, opensAt: b.opens + ":00", closesAt: b.closes + ":00" })),
  );
  await db.insert(priceRules).values({ venueId: v.id, weekday: null, fromTime: "00:00:00", toTime: "23:59:59", price });
  if (parsed.length)
    await db.insert(venuePhotos).values(
      parsed.map((data, i) => ({ businessId: businessId!, venueId: v.id, dataBase64: data, sortOrder: i })),
    );
  return c.json({ slug });
});
