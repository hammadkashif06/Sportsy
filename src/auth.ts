import { betterAuth } from "better-auth";
import { APIError } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { eq } from "drizzle-orm";
import { createDb } from "./db/client";
import { account, session, user, verification } from "./db/schema";
import { hashPassword, verifyPassword } from "./password";
import { normalizeUsername, usernameError } from "./username";
import type { Env } from "./index";

// Everyone is just a user. Venues are opened from Settings; the opener becomes the owner (business_members).
// Google users pick their username right after first sign-in; email sign-ups give it on the form.
export function createAuth(env: Env) {
  const db = createDb(env.DATABASE_URL);
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      requireEmailVerification: false, // needs a domain for a free mail service; added later
      password: { hash: hashPassword, verify: verifyPassword },
    },
    socialProviders: {
      google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET, prompt: "select_account" },
    },
    user: {
      additionalFields: {
        role: { type: "string", defaultValue: "customer", input: false },
        username: { type: "string", required: false, input: true },
      },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (u) => {
            const raw = (u as { username?: unknown }).username;
            if (raw === undefined || raw === null || raw === "") return { data: { ...u, role: "customer" } };
            const name = normalizeUsername(raw);
            const bad = usernameError(name);
            if (bad) throw new APIError("BAD_REQUEST", { message: bad });
            const [taken] = await db.select({ id: user.id }).from(user).where(eq(user.username, name)).limit(1);
            if (taken) throw new APIError("BAD_REQUEST", { message: "That username is already taken." });
            return { data: { ...u, username: name, role: "customer" } };
          },
        },
      },
    },
  });
}
