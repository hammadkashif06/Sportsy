import { Hono } from "hono";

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
}

app.get("/", (c) => {
  const tenant = tenantFromHost(new URL(c.req.url).host);
  const who = tenant ?? "Sportsy";
  return c.html(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hello from ${who}</title></head><body style="font-family:system-ui;padding:2rem"><h1>Hello from ${who}</h1></body></html>`
  );
});

app.get("/health", (c) => c.json({ ok: true }));

export default app;
