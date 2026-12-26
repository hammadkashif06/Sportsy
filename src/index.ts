import { Hono } from "hono";
import { createAuth } from "./auth";
import { owner } from "./routes/owner";
import { pub } from "./routes/public";
import { api } from "./routes/api";
import { booking } from "./routes/booking";
import { deleteCookie, getCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
import { createDb } from "./db/client";
import { user } from "./db/schema";

const RESERVED = new Set(["www", "admin", "dashboard", "api"]);

// Returns the tenant subdomain for hosts like "venue.example.com", or null for the main site.
// On workers.dev (sportsy.<account>.workers.dev) there are no tenant subdomains.
export function tenantFromHost(host: string): string | null {
  const h = host.split(":")[0].toLowerCase();
  if (h.endsWith(".workers.dev") || h === "localhost") return null;
  const parts = h.split(".");
  if (parts.length < 3) return null;
  const sub = parts[0];
  return RESERVED.has(sub) ? null : sub;
}

const app = new Hono<{ Bindings: Env }>();

export interface Env {
  DATABASE_URL: string;
  ASSETS: Fetcher;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
}

app.get("/health", (c) => c.json({ ok: true }));

app.on(["GET", "POST"], "/api/auth/*", (c) => createAuth(c.env).handler(c.req.raw));

const spa = (c: { env: Env; req: { url: string } }) => c.env.ASSETS.fetch(new Request(new URL("/", c.req.url)));

// Sign-in page is the React app.
app.get("/signin", (c) => spa(c));
app.get("/bookings", (c) => spa(c));

app.get("/api/me", async (c) => {
  const s = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.json({ user: null }, 401);
  const u = s.user as { id: string; name: string; email: string; image?: string; role?: string };
  return c.json({ user: { id: u.id, name: u.name, email: u.email, image: u.image ?? null, role: u.role ?? "customer" } });
});

// After Google sign-in: send owners to their venues and customers to the home page.
app.get("/me", async (c) => {
  const auth = createAuth(c.env);
  const s = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.redirect("/signin");
  const u = s.user as { id: string; role?: string };
  let role = u.role ?? "customer";
  // An existing customer who picked "I own a venue" becomes an owner. Admin can never be self-assigned.
  if (role === "customer" && getCookie(c, "sportsy_role") === "owner") {
    await createDb(c.env.DATABASE_URL).update(user).set({ role: "owner" }).where(eq(user.id, u.id));
    role = "owner";
  }
  // Someone sent here from a booking page goes back to it (cookie set by /signin?next=/v/...).
  const next = getCookie(c, "sportsy_next");
  if (next) {
    deleteCookie(c, "sportsy_next", { path: "/" });
    if (/^\/v\/[\w\-/?=&:%.]{1,300}$/.test(next) && !next.includes("//")) return c.redirect(next);
  }
  return c.redirect(role === "owner" ? "/owner" : "/");
});

app.route("/", owner);
app.route("/", api);
app.route("/", booking);
app.route("/", pub);

export default app;
