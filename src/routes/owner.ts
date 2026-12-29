import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb } from "../db/client";
import {
  areas, businessMembers, businessRoles, businesses, categories, priceRules, venues,
} from "../db/schema";
import { slugify } from "../ui";
import { parseForm, saveChildren } from "../venueForm";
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
  const parsed = parseForm(b);
  if ("error" in parsed) return c.json({ error: parsed.error }, 400);
  const d = parsed.data;
  const price = Math.max(0, Math.min(1_000_000, Math.floor(Number(b.price) || 0)));

  const db = createDb(c.env.DATABASE_URL);
  const [area] = await db.select().from(areas).where(eq(areas.id, d.areaId)).limit(1);
  const [cat] = await db.select().from(categories).where(eq(categories.slug, "cricket")).limit(1);
  if (!area || !cat) return c.json({ error: "Pick an area" }, 400);

  // Reuse the owner's business or create one (subdomain = slug of the venue name, unique).
  let [m] = await db.select().from(businessMembers).where(eq(businessMembers.userId, u.id)).limit(1);
  let businessId = m?.businessId;
  if (!businessId) {
    let sub = slugify(d.name);
    if (RESERVED.has(sub)) sub += "-venue";
    const taken = await db.select({ id: businesses.id }).from(businesses).where(eq(businesses.subdomain, sub)).limit(1);
    if (taken.length) sub += "-" + crypto.randomUUID().slice(0, 4);
    const [biz] = await db.insert(businesses).values({ name: d.name, subdomain: sub, status: "active" }).returning();
    businessId = biz.id;
    const roles = await db.insert(businessRoles).values(DEFAULT_ROLES.map((r) => ({ businessId: biz.id, ...r }))).returning();
    await db.insert(businessMembers).values({ businessId, userId: u.id, role: "owner", roleId: roles.find((r) => r.isOwner)!.id });
  }

  let slug = slugify(d.name);
  const dup = await db.select({ id: venues.id }).from(venues).where(eq(venues.slug, slug)).limit(1);
  if (dup.length) slug += "-" + crypto.randomUUID().slice(0, 4);

  const [v] = await db.insert(venues).values({
    businessId, areaId: area.id, categoryId: cat.id, name: d.name, slug, type: d.type, slotMinutes: d.slotMinutes,
    description: d.description || null, address: d.address || null, phone: d.phone, paymentInstructions: d.pay || null, published: d.published,
  }).returning();
  const err = await saveChildren(db, v, d);
  if (err) return c.json({ error: err }, 400);
  await db.insert(priceRules).values({ venueId: v.id, weekday: null, fromTime: "00:00:00", toTime: "23:59:59", price });
  return c.json({ slug });
});
