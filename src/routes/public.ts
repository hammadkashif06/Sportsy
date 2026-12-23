import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb } from "../db/client";
import { areas, openingHours, priceRules, venuePhotos, venues, venueUnits } from "../db/schema";
import { esc, layout } from "../ui";
import type { Env } from "../index";

export const pub = new Hono<{ Bindings: Env }>();

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hm = (t: string) => t.slice(0, 5);
const pkr = (n: number) => "Rs " + n.toLocaleString("en-PK");

pub.get("/photos/:id", async (c) => {
  const db = createDb(c.env.DATABASE_URL);
  const [p] = await db.select().from(venuePhotos).where(eq(venuePhotos.id, c.req.param("id"))).limit(1).catch(() => []);
  if (!p) return c.notFound();
  const bin = atob(p.dataBase64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Response(bytes, { headers: { "content-type": p.contentType, "cache-control": "public, max-age=31536000, immutable" } });
});

pub.get("/v/:slug", async (c) => {
  const db = createDb(c.env.DATABASE_URL);
  const [v] = await db.select().from(venues).where(eq(venues.slug, c.req.param("slug"))).limit(1);
  if (!v || !v.published) return c.notFound();
  const [area] = await db.select().from(areas).where(eq(areas.id, v.areaId)).limit(1);
  const [photos, units, hours, prices] = await Promise.all([
    db.select({ id: venuePhotos.id }).from(venuePhotos).where(eq(venuePhotos.venueId, v.id)).orderBy(venuePhotos.sortOrder),
    db.select().from(venueUnits).where(eq(venueUnits.venueId, v.id)).orderBy(venueUnits.sortOrder),
    db.select().from(openingHours).where(eq(openingHours.venueId, v.id)),
    db.select().from(priceRules).where(eq(priceRules.venueId, v.id)),
  ]);
  const s = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers }).catch(() => null);
  const user = s ? (s.user as { name: string }) : null;

  const gallery = photos.length
    ? `<div class="gallery">${photos.map((p) => `<img src="/photos/${p.id}" alt="${esc(v.name)}" loading="lazy">`).join("")}</div>`
    : "";
  const sameHours = hours.length === 7 && new Set(hours.map((h) => h.opensAt + h.closesAt)).size === 1;
  const hoursHtml = sameHours
    ? `Every day ${hm(hours[0].opensAt)} to ${hm(hours[0].closesAt)}`
    : `<table>${hours.sort((a, b) => a.weekday - b.weekday).map((h) => `<tr><td>${DAYS[h.weekday]}</td><td>${hm(h.opensAt)} to ${hm(h.closesAt)}</td></tr>`).join("")}</table>`;
  const price = prices.length ? Math.min(...prices.map((p) => p.price)) : 0;

  const body = `${c.req.query("new") ? `<div class="banner">Your venue page is live. Share this link with your customers.</div>` : ""}
${gallery}
<h1>${esc(v.name)}</h1>
<p><span class="pill">${v.type === "indoor" ? "Indoor" : "Ground"}</span><span class="pill">Cricket</span><span class="pill">${esc(area?.name)}, ${esc(area?.city)}</span></p>
${v.description ? `<p>${esc(v.description)}</p>` : ""}
<div class="card"><b>${pkr(price)}</b> per ${v.slotMinutes} min slot<br><span class="muted">${hoursHtml}</span></div>
<div class="card"><b>Book a slot</b><p class="muted">${units.length} ${v.type === "indoor" ? (units.length > 1 ? "halls" : "hall") : (units.length > 1 ? "pitches" : "pitch")} available. Online booking is coming in the next step.</p></div>
${v.address || v.phone ? `<div class="card">${v.address ? `<div>${esc(v.address)}</div>` : ""}${v.phone ? `<div><a href="tel:${esc(v.phone)}">${esc(v.phone)}</a></div>` : ""}</div>` : ""}
${v.paymentInstructions ? `<div class="card"><b>How to pay</b><p style="white-space:pre-line">${esc(v.paymentInstructions)}</p><p class="muted">Pay the venue directly. Your booking is confirmed once the venue receives payment.</p></div>` : ""}`;
  return c.html(layout(`${v.name} | Sportsy`, body, user));
});
