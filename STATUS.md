# Status

Last updated: 2026-12-23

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

## Next
Follow the build order in `docs/PITCH.md`. Start with step 1 (schema and migration), then step 2 (Google auth; owner needs to create Google OAuth credentials).

## Notes
- Schema changes: edit `src/db/schema.ts`, then `npm run db:generate`, then `DATABASE_URL=<neon pooled url> npm run db:migrate`.
- `src/index.ts` still serves the hello-world page; the db client is ready but no route uses it yet.
- R2 permission not granted to the Cloudflare connector yet. Add it when photos are built.
- No custom domain yet. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Free-plan limits: see `CLAUDE.md`.
