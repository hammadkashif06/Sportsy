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
- Deploy: GitHub to Cloudflare Workers Builds, automatic on push to `main`. Connected 2026-12-21.
- No custom domain yet; using workers.dev. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Handoff: repo docs (`CLAUDE.md`, `STATUS.md`, `docs/`) let another Claude account continue.
