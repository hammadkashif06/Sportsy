# Status

Last updated: 2026-12-23 (step 1 done)

Current focus: pitch prototype for venue owners. Scope and build order: `docs/PITCH.md`.

## Done
- Project plan written (Claude doc "Sportsy project plan").
- Architecture and stack decided (see `CLAUDE.md`).
- GitHub repo created and connected to Claude. Neon (project "Sportsy", Singapore) and Cloudflare connected to Claude with limited permissions.
- workers.dev subdomain registered on Cloudflare: `sportsy` (app URL will be `sportsy.sportsy.workers.dev`).
- Hello world Hono Worker written (`src/index.ts`), typechecks and bundles. No domain yet, so subdomain routing is only unit-level (`tenantFromHost`).
- Drizzle + Neon serverless driver wired: `src/db/schema.ts`, `src/db/client.ts`, `drizzle.config.ts`. First migration `drizzle/0000_init.sql` applied to Neon production branch (`businesses` table, `business_status` enum, `drizzle.__drizzle_migrations`). Verified with a live query.
- Workers Builds IS connected (verified 2026-12-23 via Cloudflare builds API: trigger repo `Sportsy`, branch `main`; builds for commits b652596, 01d0ebb, 0fd6025 all succeeded). Every push to `main` deploys.
- `DATABASE_URL` (Neon pooled connection string) set as a Worker secret on `sportsy`. Never stored in the repo.
- Pitch step 1 done: schema for users/sessions (Better Auth tables, `user.role`), business_members, areas, categories, venues, venue_units, venue_photos (base64 in Neon), opening_hours, price_rules, bookings. Migration `0001` applied to Neon with exclusion constraint `bookings_no_overlap` (unit + time range, ignores cancelled) and `btree_gist`; tested: overlap rejected, back-to-back allowed. Demo data confirmed: Karachi, cricket (indoor and ground).

## In progress
Nothing half-done. Next session starts step 2 (Google sign-in) from scratch:
1. Ask Hammad to create Google OAuth credentials (Google Cloud Console > APIs & Services > OAuth consent screen, then Credentials > OAuth client ID, type Web). Authorized redirect URI: `https://sportsy.sportsy.workers.dev/api/auth/callback/google`. Guide him one step at a time.
2. He gives the client id and secret; set them as Worker secrets `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, plus `BETTER_AUTH_SECRET` (random) and `BETTER_AUTH_URL`. Never commit them.
3. Add Better Auth (Drizzle adapter, tables already exist in the schema), mount at `/api/auth/*` in `src/index.ts`, role (customer or owner) chosen at signup.

## Next
Step 2: Google sign-in with Better Auth (owner must create Google OAuth credentials; I will guide). Then follow `docs/PITCH.md` steps 3-7. Seed data (areas, cricket category, demo venues) comes in step 5.

## Notes
- Migrations: the sandbox cannot reach Neon directly (drizzle-kit migrate hangs). Apply via the Neon MCP `run_sql_transaction` with the generated SQL, then insert the file's sha256 and journal `when` into `drizzle.__drizzle_migrations` so drizzle stays in sync. Locally with network access, `DATABASE_URL=... npm run db:migrate` works.
- Bookings have no hold/expiry yet (pitch drops it): status awaiting_payment, confirmed, cancelled, blocked.
- Schema changes: edit `src/db/schema.ts`, then `npm run db:generate`, then `DATABASE_URL=<neon pooled url> npm run db:migrate`.
- `src/index.ts` still serves the hello-world page; the db client is ready but no route uses it yet.
- R2 permission not granted to the Cloudflare connector yet. Add it when photos are built.
- No custom domain yet. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Free-plan limits: see `CLAUDE.md`.
