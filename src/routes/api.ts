import { Hono } from "hono";
import { eq } from "drizzle-orm";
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

api.get("/api/venues/:slug", async (c) => {
  const db = createDb(c.env.DATABASE_URL);
  const [v] = await db.select().from(venues).where(eq(venues.slug, c.req.param("slug"))).limit(1);
  if (!v || !v.published) return c.json({ error: "Not found" }, 404);
  const [[area], [cat], photos, units, hours, prices] = await Promise.all([
    db.select().from(areas).where(eq(areas.id, v.areaId)).limit(1),
    db.select().from(categories).where(eq(categories.id, v.categoryId)).limit(1),
    db.select({ id: venuePhotos.id }).from(venuePhotos).where(eq(venuePhotos.venueId, v.id)).orderBy(venuePhotos.sortOrder),
    db.select({ id: venueUnits.id, name: venueUnits.name }).from(venueUnits).where(eq(venueUnits.venueId, v.id)).orderBy(venueUnits.sortOrder),
    db.select().from(openingHours).where(eq(openingHours.venueId, v.id)),
    db.select().from(priceRules).where(eq(priceRules.venueId, v.id)),
  ]);
  c.header("cache-control", "public, max-age=30");
  return c.json({
    name: v.name, slug: v.slug, type: v.type, sport: cat?.name ?? "Cricket",
    area: area ? { name: area.name, city: area.city } : null,
    description: v.description, address: v.address, phone: v.phone,
    paymentInstructions: v.paymentInstructions, slotMinutes: v.slotMinutes,
    pricePerSlot: prices.length ? Math.min(...prices.map((p) => p.price)) : 0,
    hours: hours.map((h) => ({ weekday: h.weekday, opens: h.opensAt.slice(0, 5), closes: h.closesAt.slice(0, 5) })),
    photos: photos.map((p) => p.id),
    units,
  });
});
