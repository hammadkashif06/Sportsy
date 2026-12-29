import { and, eq, inArray, isNull } from "drizzle-orm";
import type { Db } from "./db/client";
import { bookings, openingHours, venuePhotos, venueUnits, venues } from "./db/schema";

// Shared by "open a venue" and "edit venue": validation and saving of hours, halls or pitches and photos.
export interface UnitIn { id?: string; name: string; description: string; facilities: string[]; keep: string[]; add: string[] }
export interface FormData {
  name: string; type: "indoor" | "ground"; areaId: string; address: string; phone: string; description: string; pay: string;
  slotMinutes: number; published: boolean;
  hours: { weekday: number; opens: string; closes: string }[];
  units: UnitIn[];
  keepPhotos: string[]; addPhotos: string[];
}

const timeOk = (t: unknown) => /^\d{2}:\d{2}$/.test(String(t));
const jpeg = (list: unknown, max: number): string[] | null => {
  const out: string[] = [];
  for (const p of (Array.isArray(list) ? list : []).slice(0, max)) {
    const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(p));
    if (!m || m[1].length > 300_000) return null;
    out.push(m[1]);
  }
  return out;
};
const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);

export function parseForm(b: Record<string, any>): { error: string } | { data: FormData } {
  const name = str(b.name, 80);
  if (!name) return { error: "Enter a venue name" };
  const phone = str(b.phone, 30);
  if (!/^\+?[\d\s-]{10,16}$/.test(phone)) return { error: "Enter a phone or WhatsApp number customers can reach (at least 10 digits)" };
  const hours = (Array.isArray(b.hours) ? b.hours : []).filter((h: any) => h?.open && Number(h.weekday) >= 0 && Number(h.weekday) <= 6) as { weekday: number; opens: string; closes: string }[];
  if (!hours.length) return { error: "Open at least one day" };
  for (const h of hours) if (!timeOk(h.opens) || !timeOk(h.closes) || h.opens >= h.closes) return { error: "Closing time must be after opening time" };
  const unitsIn = (Array.isArray(b.units) ? b.units : []) as any[];
  if (unitsIn.length < 1 || unitsIn.length > 12) return { error: "Add at least one hall or pitch" };
  const units: UnitIn[] = [];
  for (const u of unitsIn) {
    const un = str(u.name, 40);
    if (!un) return { error: "Give every hall or pitch a name" };
    const add = jpeg(u.addPhotos, 4);
    if (!add) return { error: "A photo is invalid or too large" };
    units.push({
      id: typeof u.id === "string" ? u.id : undefined, name: un, description: str(u.description, 400),
      facilities: (Array.isArray(u.facilities) ? u.facilities : []).map((f: unknown) => str(f, 40)).filter(Boolean).slice(0, 12),
      keep: (Array.isArray(u.keepPhotos) ? u.keepPhotos : []).filter((x: unknown) => typeof x === "string"), add,
    });
  }
  const add = jpeg(b.addPhotos, 8);
  if (!add) return { error: "A photo is invalid or too large" };
  const keepPhotos = (Array.isArray(b.keepPhotos) ? b.keepPhotos : []).filter((x: unknown) => typeof x === "string") as string[];
  if (keepPhotos.length + add.length > 8) return { error: "Up to 8 venue photos" };
  return {
    data: {
      name, type: b.type === "ground" ? "ground" : "indoor", areaId: String(b.areaId ?? ""), address: str(b.address, 200), phone,
      description: str(b.description, 600), pay: str(b.pay, 400), slotMinutes: [60, 90, 120].includes(Number(b.slotMinutes)) ? Number(b.slotMinutes) : 60,
      published: b.published !== false, hours, units, keepPhotos, addPhotos: add,
    },
  };
}

// Writes hours, halls and photos for a venue. Returns an error message when a hall with bookings would be removed.
export async function saveChildren(db: Db, v: { id: string; businessId: string }, d: FormData): Promise<string | null> {
  const existing = await db.select().from(venueUnits).where(eq(venueUnits.venueId, v.id));
  const keepIds = new Set(d.units.filter((u) => u.id).map((u) => u.id));
  const removed = existing.filter((u) => !keepIds.has(u.id));
  if (removed.length) {
    const used = await db.select({ id: bookings.unitId }).from(bookings).where(inArray(bookings.unitId, removed.map((u) => u.id))).limit(1);
    if (used.length) return "A hall or pitch with bookings can't be removed. Rename it instead.";
  }

  await db.delete(openingHours).where(eq(openingHours.venueId, v.id));
  await db.insert(openingHours).values(d.hours.map((h) => ({ venueId: v.id, weekday: h.weekday, opensAt: h.opens + ":00", closesAt: h.closes + ":00" })));

  if (removed.length) await db.delete(venueUnits).where(inArray(venueUnits.id, removed.map((u) => u.id)));
  const photos = await db.select({ id: venuePhotos.id, unitId: venuePhotos.unitId }).from(venuePhotos).where(eq(venuePhotos.venueId, v.id));
  for (const [i, u] of d.units.entries()) {
    const fields = { name: u.name, description: u.description || null, facilities: u.facilities, sortOrder: i };
    let unitId = u.id && existing.some((e) => e.id === u.id) ? u.id : undefined;
    if (unitId) await db.update(venueUnits).set(fields).where(and(eq(venueUnits.id, unitId), eq(venueUnits.venueId, v.id)));
    else [{ id: unitId }] = await db.insert(venueUnits).values({ businessId: v.businessId, venueId: v.id, ...fields }).returning({ id: venueUnits.id });
    const mine = photos.filter((p) => p.unitId === unitId);
    const keep = u.keep.filter((id) => mine.some((p) => p.id === id));
    const drop = mine.filter((p) => !keep.includes(p.id));
    if (drop.length) await db.delete(venuePhotos).where(inArray(venuePhotos.id, drop.map((p) => p.id)));
    for (const [j, id] of keep.entries()) await db.update(venuePhotos).set({ sortOrder: j }).where(eq(venuePhotos.id, id));
    if (u.add.length) await db.insert(venuePhotos).values(u.add.map((data, j) => ({ businessId: v.businessId, venueId: v.id, unitId, dataBase64: data, sortOrder: keep.length + j })));
  }

  // Venue photos (not tied to a hall). The site logo is a hidden venue photo and is never touched here.
  const venueRows = await db.select({ id: venuePhotos.id }).from(venuePhotos).where(and(eq(venuePhotos.venueId, v.id), isNull(venuePhotos.unitId)));
  const logoId = await logoPhotoId(db, v.id);
  const keep = d.keepPhotos.filter((id) => venueRows.some((p) => p.id === id));
  const drop = venueRows.filter((p) => !keep.includes(p.id) && p.id !== logoId);
  if (drop.length) await db.delete(venuePhotos).where(inArray(venuePhotos.id, drop.map((p) => p.id)));
  for (const [j, id] of keep.entries()) await db.update(venuePhotos).set({ sortOrder: j }).where(eq(venuePhotos.id, id));
  if (d.addPhotos.length) await db.insert(venuePhotos).values(d.addPhotos.map((data, j) => ({ businessId: v.businessId, venueId: v.id, dataBase64: data, sortOrder: keep.length + j })));
  return null;
}

async function logoPhotoId(db: Db, venueId: string): Promise<string | null> {
  const [r] = await db.select({ site: venues.site }).from(venues).where(eq(venues.id, venueId)).limit(1);
  return ((r?.site ?? {}) as { logoPhotoId?: string }).logoPhotoId ?? null;
}
