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

// Venue pages are the React app (web/); the Worker serves its index.html for any /v/... path.
pub.get("/v/*", (c) => c.env.ASSETS.fetch(new Request(new URL("/", c.req.url))));
