# Status

Last updated: 2026-12-28 (waiting for live-site testing by Hammad)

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

- UI: Hammad designs key screens in Stitch (single prompt in `docs/STITCH_PROMPTS.md`, 8 screens, each in light and dark, desktop and mobile). Claude builds logic with plain UI first, then wires each exported design in.

- Design agreed (see `docs/DESIGN.md`): light and dark themes, 3-screen booking flow (venue page, date calendar with rings, hours rings). Visual reference: https://claude.ai/artifact/FYdBBX2BZhXahhDL2z6RTu. Built in the app so far: sign-in, venue page, date and hours screens (owner pages and `/` still plain). Hammad approved React + Tailwind + shadcn/ui (2026-12-24). All screens will be built according to the design.

- Front end set up: React + Vite + Tailwind v4 + shadcn-style components in `web/` (tokens and light/dark toggle in `web/src/index.css`, `useTheme`). Vite builds to `web/dist`, served by the Worker as static assets; `wrangler.toml` runs `npm run build:web` before every deploy. Worker-first routes: `/api/*`, `/v/*`, `/owner*`, `/signin`, `/me`, `/photos/*`, `/health`. `/v/<slug>` now serves the React venue page (screen 1 of the design, reads `GET /api/venues/:slug`). `/` is a placeholder React home. Owner pages and sign-in are still plain server HTML.
- Local dev: `npm run dev` (Worker) and `npm run dev:web` (Vite, proxies /api). Typecheck: `npm run typecheck`.
- Sign-in page rebuilt in React to a professional, responsive standard (desktop split screen, mobile stack, light and dark): `web/src/pages/SignIn.tsx`; `/signin` serves the React app, `/api/me` returns the session user, `/me` redirects by role (existing customer who picks owner is upgraded; admin is never self-assigned). Venue page (screen 1) now has a responsive layout too (2026-12-25: mobile carousel + bottom bar, tablet, desktop photo grid + sticky booking card; checked at 390/820/1440 in light and dark).

- Screens 2 and 3 built (2026-12-25): date calendar with fill rings (`web/src/pages/DatePage.tsx`) and hour rings (`TimePage.tsx`), shared frame `components/booking/BookingShell.tsx`; routes `/v/:slug/date` and `/v/:slug/time`. Responsive (phone bottom bar, desktop side card), light and dark, checked at 390/820/1440 px. Hall/pitch choice is a row of chips on screen 3. After "Book" a "Request sent" view shows total, status and the venue's payment details.
- Booking APIs: `GET /api/venues/:slug/availability?month=YYYY-MM`, `GET /api/venues/:slug/day?date=&unit=`, `POST /api/bookings` (signed-in only; 409 on overlap through `bookings_no_overlap`; max 5 unpaid requests per customer; 400 outside hours or in the past). Slot logic is pure and tested in `src/slots.ts` (Pakistan time, UTC+5). Booking while signed out goes to `/signin?next=...`; `/me` returns the person to the same hours via cookie `sportsy_next`.
- Testing done: pure logic tests, plus Chromium runs of the whole flow against a mock API that reuses `src/slots.ts` (selection rules, sign-in round trip, double-booking message, closed days, limited hours).

- Booking rules built (2026-12-27, migration 0003 applied to Neon): unpaid requests expire (venue payment window, owner can change one booking's hold); venue min/max booking length and advance-booking limit enforced on the server; customer can cancel or change an unpaid booking inside the window (My bookings); owner can move, cancel or hold any booking (dashboard "Change time"); customer sees venue phone and WhatsApp after booking; owner venue settings page `/owner/<slug>/settings` (payment window, limits, pricing rules by day and time). Confirmation is shown on the My bookings page only (no push or email yet). Not yet checked on the live site; screens only typechecked and built.
- Only a longest booking length is offered (no shortest; the minimum is always one slot), 2026-12-27.
- Fixed (2026-12-27): when changing a booking, its own current slot now shows as free (`exclude` param on the day endpoint).
- Edit venue screen built (2026-12-27): `/owner/<slug>/edit` (reached from venue settings): show/hide venue, name, type, area, address, phone, description, opening hours per day (closed days), slot length, halls or pitches (add, rename, remove only if no bookings), payment details, photos. API `GET/PUT /api/owner/venues/:slug/details` (needs `venue.edit`). Hours and slot length changes apply to new bookings only. Screens checked with mock data at 390 and 1440, light and dark; not tested on the live site.
- Privacy policy page `/privacy` added (2026-12-28) for the Google OAuth consent screen (needs app name, support email, homepage and privacy URLs before publishing).
- Round 2 changes (2026-12-28/29, from Hammad's live testing): bottom tab bar on phone and rounded sliding tabs on desktop (Home, Search, Bookings, Venues, Account); ink-spread theme switch and page transitions (View Transitions API + `motion`); live search with suggestions, filters update the list instantly; compact venue cards and smaller base font; done goes to Bookings; "List your venue" returns after sign-in; Google asks which account; pricing times in whole hours (half hours only for 90-minute slots).
- Venue creation and editing share one form (`web/src/components/owner/VenueForm.tsx`, server `src/venueForm.ts`): open 24/7 and closed days, required phone, draft saved in the browser while creating, several halls or pitches each with its own name, description, facilities and photos. Prices can differ per hall (venue settings > Pricing > pick a hall).
- Venue public page redone with tabs (Overview, Halls, Photos, Contact) and a tab per hall; owner "Venue site" page `/owner/<slug>/site` (logo, tagline, brand color for the light theme, cover photo, sections on/off, announcement banner, social links).
- Migration 0004 applied to Neon 2026-12-29: `venue_units.description/facilities`, `venue_photos.unit_id`, `price_rules.unit_id`, `venues.site` (jsonb).
- Checked with mock data at 390 and 1440 (light and dark); not tested on the live site yet.

## In progress
Screens 2 and 3 and the booking APIs are pushed but NOT yet tested against the live Neon database (the sandbox cannot reach it). Also untested live: owner flow (`/owner`, `/owner/venues/new`; Neon has 1 venue, 0 bookings on 2026-12-26). Hammad to test live: open `/v/<slug>/date`, pick a date, pick hours, Book; check the row in `bookings` and that booking the same hours again shows "Someone just booked that time". If the insert fails, check the exclusion-violation handling (`23P01`) in `src/routes/booking.ts` first. Tick step 4 in `docs/PITCH.md` after the live test.

## Done 2026-12-26: guest booking (new account design, step 2 of 7)
- Booking without an account: `POST /api/bookings` takes `guestName` + `guestPhone` when signed out (no booking limit for guests). Signed-in people book as their account (limit of 5 unpaid stays). Client: `web/src/components/booking/GuestSheet.tsx` (details sheet), `web/src/lib/guest.ts` (browser remembers guest booking ids and details in localStorage).
- `/bookings` page (`MyBookings.tsx`, link "My bookings" in the top bar): `POST /api/bookings/mine` returns everything for a signed-in account, or for guests only the remembered bookings that have not finished yet. Guests see the sign-up nudge.
- Tested with Chromium (puppeteer-core) against a mock API: sheet, submit, saved id, bookings page, phone and desktop. NOT tested against live Neon.
- Accounts (2026-12-26, step 3 of 7), pushed, NOT yet tested live: no role choice on sign-in; `/signin` has Google plus email + password (sign in / create account with full name, username, email, password); `/username` page (Google users pick a unique username once, live availability check via `GET /api/username/check`, `POST /api/username`); `/me` sends people without a username to `/username`; `/settings` page (profile, My bookings, "Open a venue" or "My venues", Sign out); the top bar avatar links to Settings. Owner pages (`/owner*`) now need only a signed-in user; opening the first venue creates the business, its Owner role (`business_roles`) and the membership. Passwords use PBKDF2 (15,000 rounds, `src/password.ts`) because the free Workers plan allows 10 ms CPU per request; test email sign-up live and raise the rounds after moving to a paid plan. No email verification yet (needs a domain).
- Existing two accounts have no username; they are asked on next sign-in.
- Owner area built (2026-12-26, step 4 of 7), pushed, NOT tested live: React pages `/owner` (my venues), `/owner/venues/new` (open a venue, photos resized in the browser), `/owner/:slug` (dashboard: confirmed bookings, revenue, this month, awaiting payment; bookings filtered Needs payment / Upcoming / History; "Mark paid", Cancel, Block time) and a Team tab (invite by username, change role, remove, pending invites, create/edit/delete roles with permissions). Invitations show on the invited person's `/settings` page with Accept / Decline. API in `src/routes/manage.ts` (permissions: bookings.view, bookings.manage, venue.edit, team.manage; the Owner role has all). Built-in roles Owner, Manager, Staff are copied into every business (existing business updated in Neon). `GET /api/areas` added. Old plain-HTML owner pages removed. `venue.edit` is defined but there is no edit-venue screen yet.
- Search, home and demo data (2026-12-26, steps 4 and 5), pushed, NOT checked on the live site: `/search` (area, indoor/ground, text; `GET /api/search`) and a real home page (hero search, popular venues, how it works, "Own a venue?"). Demo data applied to Neon: 5 fictional Karachi cricket venues with illustrated photos (`db/seed-demo.sql`; remove with `DELETE FROM businesses WHERE subdomain = 'demo';`). The demo business has no owner, so nobody can manage those venues; Hammad's own venue is separate.
- Still to do: edit-venue screen (permission `venue.edit` exists), demo owner/customer accounts for the pitch (step 7), live testing and bug fixing, polish and rehearsal, then Hammad's own to-dos (consent screen, secrets, domain).

## Next
0. Migration 0002 applied to Neon 2026-12-26 (username, guest_name/guest_phone, business_roles, invitations, business_members.role_id; existing business got an Owner role). NEW DIRECTION (2026-12-26, see `docs/DECISIONS.md`): guest booking, no role choice at sign-in, usernames, open a venue from Settings, invitations with custom roles, sign-out, email sign-in. Do this before search and the dashboard.
1. Live test of the booking flow (above), then fix anything it shows.
2. Search page with filters (pitch step 5) and seed demo venues so results are never empty.
3. Owner dashboard (pitch step 6): bookings list, "payment received", block a slot, totals. Blocked slots are `bookings` rows with status `blocked`.
4. Owner pages and `/` are still plain or placeholder; rebuild them in React to the same standard when reached.

## Notes
- Migrations: the sandbox cannot reach Neon directly (drizzle-kit migrate hangs). Apply via the Neon MCP `run_sql_transaction` with the generated SQL, then insert the file's sha256 and journal `when` into `drizzle.__drizzle_migrations` so drizzle stays in sync. Locally with network access, `DATABASE_URL=... npm run db:migrate` works.
- Bookings have no hold/expiry yet (pitch drops it): status awaiting_payment, confirmed, cancelled, blocked.
- Schema changes: edit `src/db/schema.ts`, then `npm run db:generate`, then `DATABASE_URL=<neon pooled url> npm run db:migrate`.
- R2 permission not granted to the Cloudflare connector yet. Add it when photos are built.
- No custom domain yet. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Free-plan limits: see `CLAUDE.md`.


## 2026-12-29 (round 3)
- Removed the brand color option (UI, API, CSS) at Hammad's request.
- Dashboard "Insights" tab: revenue/bookings per day bars (7/30/90 days, table view), busiest days and hours heatmap, per-hall bars, status split. API: `GET /api/owner/venues/:slug/insights`. Charts in `web/src/components/charts.tsx`, colors are `--viz-*` / `--heat-*` tokens in `index.css`.
- Checked dashboard, account, date, time and settings screens on phone and desktop: compact, no changes needed.

## 2026-12-29 (polish pass)
- Sticky compact header (logo, tabs, theme, account) on every page, plus sticky page title row; tabs are fully rounded.
- Page transition removed (it did not match the tab slide). Base font 14px (15px desktop), smaller buttons, inputs, cards, chips, headings.
- Dashboard: compact stat tiles, sliding Bookings/Insights/Team tabs, filter chips and Block time on one row.
- Calendar fill rings no longer count your own booking when changing a booking (`exclude` on availability API).

## 2026-12-30
- Header is one rounded bar (logo, tabs, theme, account), sticky. Tab pages have no title row; phones show logo + theme toggle.
- Insights: heatmap shows every opening hour (API returns `openHours`), donut charts for booking status and revenue by hall, table view fixed, dark scrollbars.
- Page transitions fully removed (only the theme ink transition remains).
- Phone bottom tabs are now a floating rounded bar, same style as the desktop header.
