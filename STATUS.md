# Status

Last updated: 2026-12-21

## Done
- Project plan written (Claude doc "Sportsy project plan").
- Architecture and stack decided (see `CLAUDE.md`).
- GitHub repo created and connected to Claude.
- Handoff files added.

## Next
1. Owner creates a Cloudflare account (free).
2. Owner creates a Neon account (free) and a project named `sportsy`.
3. Owner decides domain: own domain, or test first on workers.dev.
4. Hello world: Hono Worker answering on the main domain and on any subdomain ("Hello from <subdomain>"), deployed from GitHub to Cloudflare.
5. Connect Neon, add Drizzle and first migration.
6. Auth (Better Auth).
7. Implementation plan for venues, slots, search, bookings, reports.

## Notes
- Cloudflare R2 may ask for a payment card even on the free allowance. Not verified.
