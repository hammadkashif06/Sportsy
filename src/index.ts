import { Hono } from "hono";
import { createAuth } from "./auth";
import { owner } from "./routes/owner";
import { pub } from "./routes/public";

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
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  GOOGLE_CLIENT_ID: string;
  GOOGLE_CLIENT_SECRET: string;
}

app.get("/", (c) => {
  const tenant = tenantFromHost(new URL(c.req.url).host);
  const who = tenant ?? "Sportsy";
  return c.html(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Hello from ${who}</title></head><body style="font-family:system-ui;padding:2rem"><h1>Hello from ${who}</h1></body></html>`
  );
});

app.get("/health", (c) => c.json({ ok: true }));

app.on(["GET", "POST"], "/api/auth/*", (c) => createAuth(c.env).handler(c.req.raw));

const page = (body: string) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Sportsy</title></head><body style="font-family:system-ui;max-width:420px;margin:2rem auto;padding:0 1rem">${body}</body></html>`;

app.get("/signin", (c) =>
  c.html(
    page(`<h1>Sportsy</h1><p>Continue with Google as:</p>
<button data-role="customer" style="display:block;width:100%;padding:14px;margin:8px 0;font-size:16px">I want to book a venue</button>
<button data-role="owner" style="display:block;width:100%;padding:14px;margin:8px 0;font-size:16px">I own a venue</button>
<script>
document.querySelectorAll("button").forEach(b=>b.onclick=async()=>{
  document.cookie="sportsy_role="+b.dataset.role+"; path=/; max-age=600; samesite=lax";
  const r=await fetch("/api/auth/sign-in/social",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({provider:"google",callbackURL:"/me"})});
  const d=await r.json(); if(d.url) location.href=d.url;
});
</script>`),
  ),
);

app.get("/me", async (c) => {
  const s = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.redirect("/signin");
  const u = s.user as { name: string; email: string; role?: string };
  return c.html(page(`<h1>Hi ${u.name}</h1><p>${u.email}</p><p>Role: <b>${u.role}</b></p>${u.role === "owner" ? `<p><a href="/owner">Go to your venues</a></p>` : ""}`));
});

app.route("/", owner);
app.route("/", pub);

export default app;
