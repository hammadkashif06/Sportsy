# Sportsy

SaaS for sport venues. Businesses pay a registration fee to list their venues (indoor halls and outdoor grounds). Customers search by area and category and book time slots.

Read `STATUS.md` first for what is done and what is next, then `docs/PITCH.md` (current focus), `docs/HANDOFF.md`, `docs/DECISIONS.md`, `docs/PLAN.md`, `docs/FEATURES.md`. Another Claude account may continue this work at any time: commit and push after every step, and update `STATUS.md` (including an "In progress" note if you stop mid-step).

## Working rules (from the owner, Hammad)
- Keep replies very short. Give long explanations only when asked.
- Everything must run on free tiers. Warn before anything that costs money.
- Preserve existing UI and architecture. Do not rewrite working code.
- Ask before steps that reach other people or cannot be undone.

## Stack (decided)
- TypeScript everywhere, one GitHub repo.
- React for dashboards and interactive UI.
- Hono on Cloudflare Workers as the server and API. It also renders public pages (search, venue listings) on the server for SEO.
- Postgres on Neon, one shared database for all tenants. Every venue-scoped table has `business_id`. Use Neon's serverless driver (no Hyperdrive).
- Cloudflare R2 for photos. Cloudflare KV only for the subdomain-to-business lookup cache.
- Auth: Better Auth stored in Neon. For the pitch: Google sign-in only, two roles (customer, venue owner). Email and password, phone OTP and staff roles come later.
- Deploy: GitHub to Cloudflare, automatic on push to `main`, preview per pull request.
- Drizzle as the ORM and migration tool.

## Architecture rules
- Tenancy: each business gets `<name>.<domain>`. The Worker reads the subdomain, finds the business, and scopes every query to it. Reserved names: www, admin, dashboard, api.
- Free-plan limits to respect: Workers 100,000 requests/day and 10 ms CPU per request; Neon 1 GB storage; KV 1,000 writes/day. Keep server work light, serve static assets where possible.
- Double booking is prevented in the database (exclusion constraint on unit plus time range), not only in app code. A booking starts as a short hold with an expiry.
- Payments: customers pay the venue directly; owner marks "payment received" to confirm a booking. Gateway payments are a later upgrade behind an adapter.
- Photos: stored in Neon for the pitch (resized in the browser); move to R2 later.
- Venue pages are at `/v/<slug>` until a domain exists.

## Design
Every screen must match the agreed design (light and dark themes, booking flow with date rings and hour rings): see `docs/DESIGN.md` and the reference screens in `docs/design/`. UI stack for new screens: React + Tailwind + shadcn/ui, built with Vite, served by the Worker.

## Product scope
1. Website through subdomains
2. Individual users
3. Businesses (indoor venues and grounds)
4. Search by area and category
5. Slots, schedules and bookings
6. Total bookings and monthly reports

The condensed plan is in `docs/PLAN.md`; agreed features and their phases are in `docs/FEATURES.md`. Keep all docs in `docs/` up to date.

## Open questions
Registration fee model, domain (owner will buy later).

## Keeping docs current
Whenever you decide, build, change or drop something, update the matching file in `docs/` and `STATUS.md` in the same commit, without being asked.
