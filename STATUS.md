# Status

Last updated: 2026-12-23

## Done
- Project plan written (Claude doc "Sportsy project plan").
- Architecture and stack decided (see `CLAUDE.md`).
- GitHub repo created and connected to Claude. Neon (project "Sportsy", Singapore) and Cloudflare connected to Claude with limited permissions.
- workers.dev subdomain registered on Cloudflare: `sportsy` (app URL will be `sportsy.sportsy.workers.dev`).
- Hello world Hono Worker written (`src/index.ts`), typechecks and bundles. No domain yet, so subdomain routing is only unit-level (`tenantFromHost`).
- Drizzle + Neon serverless driver wired: `src/db/schema.ts`, `src/db/client.ts`, `drizzle.config.ts`. First migration `drizzle/0000_init.sql` applied to Neon production branch (`businesses` table, `business_status` enum, `drizzle.__drizzle_migrations`). Verified with a live query.
- `DATABASE_URL` (Neon pooled connection string) set as a Worker secret on `sportsy`. Never stored in the repo.

## Next
1. Connect the GitHub repo to Cloudflare Workers Builds (dashboard: Workers & Pages > Create > Import a repository), so every push to `main` deploys. (Still not connected: last deploys came from the wrangler CLI.)
2. Auth (Better Auth) on top of the Drizzle db client: user/session/account/verification tables, roles (customer, business owner, staff, admin), email + password with verification.
3. Implementation plan for venues, slots, search, bookings, reports.

## Notes
- Schema changes: edit `src/db/schema.ts`, then `npm run db:generate`, then `DATABASE_URL=<neon pooled url> npm run db:migrate`.
- `src/index.ts` still serves the hello-world page; the db client is ready but no route uses it yet.
- R2 permission not granted to the Cloudflare connector yet. Add it when photos are built.
- No custom domain yet. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Free-plan limits: see `CLAUDE.md`.
