# Decisions

Newest at the bottom. One line each: decision, then why.

- Business model: businesses pay a registration fee to list; customers search and book. Fee model (one-time, monthly, yearly) undecided.
- Modular monolith, one repo, one deployable app. Why: simplest to build and run solo, enough for the scale.
- Everything on free tiers. Why: owner preference. Upgrade path is a billing change only (Workers Paid $5/month, Neon Launch pay-as-you-go).
- Cloudflare Workers + Hono (not Next.js). Why: free plan allows 10 ms CPU per request; Next.js is heavy. Hono serves the API and server-renders public pages for SEO; React for dashboards and interactive UI.
- Neon Postgres (not Supabase, not D1). Why: free Neon scales to zero without being paused after a week of inactivity; Supabase free pauses; Postgres gives an exclusion constraint to prevent double booking. Neon serverless driver directly, no Hyperdrive (free plan caps it at 100,000 queries/day).
- One shared database for all tenants with `business_id` on tenant tables. Tenant found from the subdomain.
- Auth: Better Auth running in our own code, stored in our Neon database. Email and password with email verification first; phone OTP and Google later (SMS costs money). Do not use Neon's managed auth.
- Photos in Cloudflare R2 (free 10 GB, free egress), uploaded directly from the browser. R2 may require a payment card to enable; unverified.
- KV only for the subdomain-to-business cache (free 1,000 writes/day).
- Drizzle as ORM and migration tool.
- Payments behind an adapter; gateway undecided (depends on country).
- Deploy target: GitHub to Cloudflare Workers Builds, automatic on push to `main`. NOT actually connected yet (checked 2026-12-23: Cloudflare builds API shows no builds for `sportsy`; last deploys came from wrangler/API). Needs a dashboard connect or a GitHub Actions workflow with a Cloudflare API token.
- No custom domain yet; using workers.dev. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Handoff: repo docs (`CLAUDE.md`, `STATUS.md`, `docs/`) let another Claude account continue.
- First Drizzle schema is just `businesses` (uuid id, name, unique subdomain, status enum pending/active/suspended) in `src/db/schema.ts`; rest of domain tables come with auth and venues. Why: tenancy root first, keep the first migration small.
- Drizzle driver: `drizzle-orm/neon-http` with `@neondatabase/serverless`, using the Neon pooled connection string stored only as the Worker secret `DATABASE_URL`. Why: HTTP fetch works on Workers free plan, no TCP sockets needed.
- Migration tracking: apply schema changes with `npm run db:generate` then `npm run db:migrate` (drizzle-kit), never raw SQL. Why: keeps `drizzle.__drizzle_migrations` in sync for future migrations.
