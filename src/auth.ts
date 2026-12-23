import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { createDb } from "./db/client";
import { account, session, user, verification } from "./db/schema";
import type { Env } from "./index";

// Role is chosen on the sign-in page (cookie `sportsy_role`) and applied only when the account is first created.
// Admin can never be self-assigned.
export function createAuth(env: Env) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(createDb(env.DATABASE_URL), {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    socialProviders: {
      google: { clientId: env.GOOGLE_CLIENT_ID, clientSecret: env.GOOGLE_CLIENT_SECRET },
    },
    user: {
      additionalFields: { role: { type: "string", defaultValue: "customer", input: false } },
    },
    databaseHooks: {
      user: {
        create: {
          before: async (u, ctx) => {
            const chosen = ctx?.getCookie("sportsy_role");
            return { data: { ...u, role: chosen === "owner" ? "owner" : "customer" } };
          },
        },
      },
    },
  });
}
