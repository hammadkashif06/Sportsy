# Status

Last updated: 2026-12-25 (screens 2 and 3 pushed)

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
Step 3 code pushed, awaiting Hammad's live test: `/owner` (list), `/owner/venues/new` (form with browser-resized photos), `POST /owner/venues`, public page `/v/<slug>`, photos at `/photos/<id>`. Areas (10 Karachi areas) and category `cricket` seeded (`db/seed-lookups.sql`). Public page shows a placeholder where the slot grid goes (step 4). Tick step 3 in `docs/PITCH.md` after the live test.

- UI: Hammad designs key screens in Stitch (single prompt in `docs/STITCH_PROMPTS.md`, 8 screens, each in light and dark, desktop and mobile). Claude builds logic with plain UI first, then wires each exported design in.

- Design agreed (see `docs/DESIGN.md`): light and dark themes, 3-screen booking flow (venue page, date calendar with rings, hours rings). Visual reference: https://claude.ai/artifact/FYdBBX2BZhXahhDL2z6RTu. Not yet built in the app (current pages are plain HTML). Hammad approved React + Tailwind + shadcn/ui (2026-12-24). All screens will be built according to the design.

- Front end set up: React + Vite + Tailwind v4 + shadcn-style components in `web/` (tokens and light/dark toggle in `web/src/index.css`, `useTheme`). Vite builds to `web/dist`, served by the Worker as static assets; `wrangler.toml` runs `npm run build:web` before every deploy. Worker-first routes: `/api/*`, `/v/*`, `/owner*`, `/signin`, `/me`, `/photos/*`, `/health`. `/v/<slug>` now serves the React venue page (screen 1 of the design, reads `GET /api/venues/:slug`). `/` is a placeholder React home. Owner pages and sign-in are still plain server HTML.
- Local dev: `npm run dev` (Worker) and `npm run dev:web` (Vite, proxies /api). Typecheck: `npm run typecheck`.
- Sign-in page rebuilt in React to a professional, responsive standard (desktop split screen, mobile stack, light and dark): `web/src/pages/SignIn.tsx`; `/signin` serves the React app, `/api/me` returns the session user, `/me` redirects by role (existing customer who picks owner is upgraded; admin is never self-assigned). Venue page (screen 1) now has a responsive layout too (2026-12-25: mobile carousel + bottom bar, tablet, desktop photo grid + sticky booking card; checked at 390/820/1440 in light and dark).

- Screens 2 and 3 built (2026-12-25): date calendar with fill rings (`web/src/pages/DatePage.tsx`) and hour rings (`TimePage.tsx`), shared frame `components/booking/BookingShell.tsx`; routes `/v/:slug/date` and `/v/:slug/time`. Responsive (phone bottom bar, desktop side card), light and dark, checked at 390/820/1440 px. Hall/pitch choice is a row of chips on screen 3. After "Book" a "Request sent" view shows total, status and the venue's payment details.
- Booking APIs: `GET /api/venues/:slug/availability?month=YYYY-MM`, `GET /api/venues/:slug/day?date=&unit=`, `POST /api/bookings` (signed-in only; 409 on overlap through `bookings_no_overlap`; max 5 unpaid requests per customer; 400 outside hours or in the past). Slot logic is pure and tested in `src/slots.ts` (Pakistan time, UTC+5). Booking while signed out goes to `/signin?next=...`; `/me` returns the person to the same hours via cookie `sportsy_next`.
- Testing done: pure logic tests, plus Chromium runs of the whole flow against a mock API that reuses `src/slots.ts` (selection rules, sign-in round trip, double-booking message, closed days, limited hours).

## In progress
Screens 2 and 3 and the booking APIs are pushed but NOT yet tested against the live Neon database (the sandbox cannot reach it). Hammad to test live: open `/v/<slug>/date`, pick a date, pick hours, Book; check the row in `bookings` and that booking the same hours again shows "Someone just booked that time". If the insert fails, check the exclusion-violation handling (`23P01`) in `src/routes/booking.ts` first. Tick step 4 in `docs/PITCH.md` after the live test.

## Next
1. Live test of the booking flow (above), then fix anything it shows.
2. Search page with filters (pitch step 5) and seed demo venues so results are never empty.
3. Owner dashboard (pitch step 6): bookings list, "payment received", block a slot, totals. Blocked slots are `bookings` rows with status `blocked`.
4. Owner pages and `/` are still plain or placeholder; rebuild them in React to the same standard when reached.

## Notes
- Migrations: the sandbox cannot reach Neon directly (drizzle-kit migrate hangs). Apply via the Neon MCP `run_sql_transaction` with the generated SQL, then insert the file's sha256 and journal `when` into `drizzle.__drizzle_migrations` so drizzle stays in sync. Locally with network access, `DATABASE_URL=... npm run db:migrate` works.
- Bookings have no hold/expiry yet (pitch drops it): status awaiting_payment, confirmed, cancelled, blocked.
- Schema changes: edit `src/db/schema.ts`, then `npm run db:generate`, then `DATABASE_URL=<neon pooled url> npm run db:migrate`.
- `src/index.ts` still serves the hello-world page; the db client is ready but no route uses it yet.
- R2 permission not granted to the Cloudflare connector yet. Add it when photos are built.
- No custom domain yet. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Free-plan limits: see `CLAUDE.md`.
