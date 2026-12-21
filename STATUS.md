# Status

Last updated: 2026-12-21

## Done
- Project plan written (Claude doc "Sportsy project plan").
- Architecture and stack decided (see `CLAUDE.md`).
- GitHub repo created and connected to Claude. Neon (project "Sportsy", Singapore) and Cloudflare connected to Claude with limited permissions.
- workers.dev subdomain registered on Cloudflare: `sportsy` (app URL will be `sportsy.sportsy.workers.dev`).
- Hello world Hono Worker written (`src/index.ts`), typechecks and bundles. No domain yet, so subdomain routing is only unit-level (`tenantFromHost`).

## Next
1. Connect the GitHub repo to Cloudflare Workers Builds (dashboard: Workers & Pages > Create > Import a repository), so every push to `main` deploys.
2. Verify the live URL.
3. Connect Neon: Drizzle, first migration, `DATABASE_URL` as a Worker secret.
4. Auth (Better Auth).
5. Implementation plan for venues, slots, search, bookings, reports.

## Notes
- R2 permission not granted to the Cloudflare connector yet. Add it when photos are built.
- No custom domain yet. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Free-plan limits: see `CLAUDE.md`.
