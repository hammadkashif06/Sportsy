import { Hono } from "hono";
import { eq } from "drizzle-orm";
import { createAuth } from "../auth";
import { createDb } from "../db/client";
import { user } from "../db/schema";
import { normalizeUsername, usernameError } from "../username";
import type { Env } from "../index";

export const account = new Hono<{ Bindings: Env }>();

// Is this username free? (public, used while typing)
account.get("/api/username/check", async (c) => {
  const u = normalizeUsername(c.req.query("u"));
  const bad = usernameError(u);
  if (bad) return c.json({ ok: false, reason: bad });
  const [row] = await createDb(c.env.DATABASE_URL).select({ id: user.id }).from(user).where(eq(user.username, u)).limit(1);
  return c.json(row ? { ok: false, reason: "That username is already taken." } : { ok: true });
});

// Set the username once (people who signed in with Google).
account.post("/api/username", async (c) => {
  const s = await createAuth(c.env).api.getSession({ headers: c.req.raw.headers });
  if (!s) return c.json({ error: "Sign in first" }, 401);
  const body = (await c.req.json().catch(() => null)) as { username?: unknown } | null;
  const u = normalizeUsername(body?.username);
  const bad = usernameError(u);
  if (bad) return c.json({ error: bad }, 400);
  const db = createDb(c.env.DATABASE_URL);
  const [me] = await db.select({ username: user.username }).from(user).where(eq(user.id, s.user.id)).limit(1);
  if (me?.username) return c.json({ error: "Your username is already set." }, 409);
  try {
    await db.update(user).set({ username: u }).where(eq(user.id, s.user.id));
  } catch {
    return c.json({ error: "That username is already taken." }, 409);
  }
  return c.json({ username: u });
});
