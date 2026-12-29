import { Hono } from "hono";
import { and, asc, eq, ilike, inArray, or } from "drizzle-orm";
import { createDb } from "../db/client";
import { areas, categories, openingHours, priceRules, venuePhotos, venues, venueUnits } from "../db/schema";
import type { Env } from "../index";

export const api = new Hono<{ Bindings: Env }>();

// Public venue details used by the venue page.
api.get("/api/areas", async (c) => {
  const rows = await createDb(c.env.DATABASE_URL).select({ id: areas.id, name: areas.name, city: areas.city }).from(areas).orderBy(areas.name);
  c.header("cache-control", "public, max-age=3600");
  return c.json({ areas: rows });
});

// Search by area and type (text matches name or area). Published venues only.
api.get("/api/search", async (c) => {
  const db = createDb(c.env.DATABASE_URL);
  const type = c.req.query("type");
  const area = c.req.query("area");
  const q = (c.req.query("q") ?? "").trim().slice(0, 60).replace(/[%_]/g, "");
  const conds = [eq(venues.published, true)];
  if (type === "indoor" || type === "ground") conds.push(eq(venues.type, type));
  if (area && /^[0-9a-f-]{36}$/i.test(area)) conds.push(eq(venues.areaId, area));
  if (q) conds.push(or(ilike(venues.name, `%${q}%`), ilike(areas.name, `%${q}%`))!);
  const rows = await db
    .select({ id: venues.id, name: venues.name, slug: venues.slug, type: venues.type, slotMinutes: venues.slotMinutes, areaName: areas.name, city: areas.city })
    .from(venues).innerJoin(areas, eq(areas.id, venues.areaId))
    .where(and(...conds)).orderBy(asc(venues.name)).limit(60);
  const ids = rows.map((r) => r.id);
  const [prices, photos, units] = ids.length
    ? await Promise.all([
        db.select({ venueId: priceRules.venueId, price: priceRules.price }).from(priceRules).where(inArray(priceRules.venueId, ids)),
        db.select({ id: venuePhotos.id, venueId: venuePhotos.venueId, unitId: venuePhotos.unitId }).from(venuePhotos).where(inArray(venuePhotos.venueId, ids)).orderBy(asc(venuePhotos.sortOrder)),
        db.select({ venueId: venueUnits.venueId }).from(venueUnits).where(inArray(venueUnits.venueId, ids)),
      ])
    : [[], [], []];
  c.header("cache-control", "public, max-age=30");
  return c.json({
    venues: rows.map((r) => ({
      name: r.name, slug: r.slug, type: r.type, slotMinutes: r.slotMinutes, area: `${r.areaName}, ${r.city}`,
      price: Math.min(...prices.filter((p) => p.venueId === r.id).map((p) => p.price), Infinity) === Infinity ? 0 : Math.min(...prices.filter((p) => p.venueId === r.id).map((p) => p.price)),
      cover: (photos.find((p) => p.venueId === r.id && !p.unitId) ?? photos.find((p) => p.venueId === r.id))?.id ?? null,
      units: units.filter((u) => u.venueId === r.id).length,
    })),
  });
});

api.get("/api/venues/:slug", async (c) => {
  const db = createDb(c.env.DATABASE_URL);
  const [v] = await db.select().from(venues).where(eq(venues.slug, c.req.param("slug"))).limit(1);
  if (!v || !v.published) return c.json({ error: "Not found" }, 404);
  const [[area], [cat], photos, units, hours, prices] = await Promise.all([
    db.select().from(areas).where(eq(areas.id, v.areaId)).limit(1),
    db.select().from(categories).where(eq(categories.id, v.categoryId)).limit(1),
    db.select({ id: venuePhotos.id, unitId: venuePhotos.unitId }).from(venuePhotos).where(eq(venuePhotos.venueId, v.id)).orderBy(venuePhotos.sortOrder),
    db.select({ id: venueUnits.id, name: venueUnits.name, description: venueUnits.description, facilities: venueUnits.facilities }).from(venueUnits).where(eq(venueUnits.venueId, v.id)).orderBy(venueUnits.sortOrder),
    db.select().from(openingHours).where(eq(openingHours.venueId, v.id)),
    db.select().from(priceRules).where(eq(priceRules.venueId, v.id)),
  ]);
  const site = (v.site ?? {}) as Record<string, any>;
  const gallery = photos.filter((p) => !p.unitId && p.id !== site.logoPhotoId).map((p) => p.id);
  if (site.coverPhotoId && gallery.includes(site.coverPhotoId)) gallery.unshift(...gallery.splice(gallery.indexOf(site.coverPhotoId), 1));
  const unitPrice = (id: string) => { const own = prices.filter((p) => p.unitId === id); const list = own.length ? own : prices.filter((p) => !p.unitId); return list.length ? Math.min(...list.map((p) => p.price)) : 0; };
  c.header("cache-control", "public, max-age=30");
  return c.json({
    site: { tagline: site.tagline ?? "", accent: site.accent ?? "", logo: site.logoPhotoId ?? null, banner: site.banner ?? null, links: site.links ?? {}, sections: { about: true, halls: true, gallery: true, prices: true, contact: true, hours: true, ...(site.sections ?? {}) } },
    name: v.name, slug: v.slug, type: v.type, sport: cat?.name ?? "Cricket",
    area: area ? { name: area.name, city: area.city } : null,
    description: v.description, address: v.address, phone: v.phone,
    paymentInstructions: v.paymentInstructions, slotMinutes: v.slotMinutes,
    paymentWindowMinutes: v.paymentWindowMinutes, minSlots: v.minSlots, maxSlots: v.maxSlots, maxAdvanceDays: v.maxAdvanceDays,
    pricePerSlot: prices.length ? Math.min(...prices.map((p) => p.price)) : 0,
    hours: hours.map((h) => ({ weekday: h.weekday, opens: h.opensAt.slice(0, 5), closes: h.closesAt.slice(0, 5) })),
    photos: gallery,
    units: units.map((u) => ({ id: u.id, name: u.name, description: u.description, facilities: u.facilities, photos: photos.filter((p) => p.unitId === u.id).map((p) => p.id), price: unitPrice(u.id) })),
  });
});
