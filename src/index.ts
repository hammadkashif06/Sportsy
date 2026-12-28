import { Hono } from "hono";
import { createAuth } from "./auth";
import { owner } from "./routes/owner";
import { pub } from "./routes/public";
import { api } from "./routes/api";
import { booking } from "./routes/booking";
import { account } from "./routes/account";
import { manage } from "./routes/manage";
import { deleteCookie, getCookie } from "hono/cookie";
import { eq } from "drizzle-orm";
import { createDb } from "./db/client";
import { businessMembers } from "./db/schema";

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
app.get("/username", (c) => spa(c));
app.get("/settings", (c) => spa(c));
app.get("/search", (c) => spa(c));
app.get("/privacy", (c) => spa(c));
app.get("/owner", (c) => spa(c));
app.get("/owner/*", (c) => spa(c));

app.get("/api/me", async (c) => {
  const s = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.json({ user: null }, 401);
  const u = s.user as { id: string; name: string; email: string; image?: string; role?: string; username?: string | null };
  const [m] = await createDb(c.env.DATABASE_URL).select({ b: businessMembers.businessId }).from(businessMembers).where(eq(businessMembers.userId, u.id)).limit(1);
  return c.json({ user: { id: u.id, name: u.name, email: u.email, image: u.image ?? null, role: u.role ?? "customer", username: u.username ?? null, hasVenue: !!m } });
});

// After sign-in: new people pick a username first; then back to where they were, or home.
app.get("/me", async (c) => {
  const s = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.redirect("/signin");
  if (!(s.user as { username?: string | null }).username) return c.redirect("/username");
  const next = getCookie(c, "sportsy_next");
  if (next) {
    deleteCookie(c, "sportsy_next", { path: "/" });
    if (/^(\/v\/[\w\-/?=&:%.]{1,300}|\/owner\/venues\/new)$/.test(next) && !next.includes("//")) return c.redirect(next);
  }
  return c.redirect("/");
});

app.route("/", account);
app.route("/", manage);
app.route("/", owner);
app.route("/", api);
app.route("/", booking);
app.route("/", pub);

export default app;
