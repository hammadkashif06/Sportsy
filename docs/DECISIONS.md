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
- Deploy: GitHub to Cloudflare Workers Builds, automatic on push to `main`. Connected and working (verified 2026-12-23: trigger on repo Sportsy/main, three successful builds). An earlier note saying it was not connected was wrong.
- No custom domain yet; using workers.dev. Wildcard subdomain routing can only be tested once a domain is on Cloudflare.
- Handoff: repo docs (`CLAUDE.md`, `STATUS.md`, `docs/`) let another Claude account continue.
- First Drizzle schema is just `businesses` (uuid id, name, unique subdomain, status enum pending/active/suspended) in `src/db/schema.ts`; rest of domain tables come with auth and venues. Why: tenancy root first, keep the first migration small.
- Drizzle driver: `drizzle-orm/neon-http` with `@neondatabase/serverless`, using the Neon pooled connection string stored only as the Worker secret `DATABASE_URL`. Why: HTTP fetch works on Workers free plan, no TCP sockets needed.
- Migration tracking: apply schema changes with `npm run db:generate` then `npm run db:migrate` (drizzle-kit), never raw SQL. Why: keeps `drizzle.__drizzle_migrations` in sync for future migrations.
- Current goal (2026-12-23): a prototype to pitch to a few venue clients, not the full MVP. Features tagged P in docs/PLAN.md and the "Sportsy features" Claude doc are the starting point; exact pitch scope still being agreed.
- Payments (Option A): customers pay the venue directly (bank, Easypaisa, JazzCash, Raast). A booking stays "awaiting payment" until the owner clicks "payment received", and is released if the payment deadline passes. Sportsy earns only the registration fee. Gateway payments, proof upload and deposits are later upgrades.
- Auth for now: Google sign-in only, two roles chosen at signup (customer or venue owner); platform role plus a business_members table. Email and password later when a domain and email sender exist. Why: no email sending or password hashing needed on the free plan.
- Pitch scope agreed 2026-12-23 (details in docs/PITCH.md): audience is venue owners only; customer side only needs real booking; photos stored in Neon for now, R2 after the pitch (venues will be re-entered); no domain yet, venue pages at /v/<slug>, real subdomains once a domain is bought (owner will buy later); phone-first.
- Dropped for the pitch: payment deadline and auto release, my bookings, admin screen, registration fee page, staff roles, reports, email/SMS.

## 2026-12-23 Schema for the pitch
- Demo city and sport confirmed: Karachi, cricket only (indoor and ground). `categories` table is kept so more sports can be added.
- Bookable `venue_units` (pitch/hall) per venue; double booking prevented per unit by exclusion constraint `bookings_no_overlap`. Owner-blocked slots are bookings with status `blocked` and no customer.
- Better Auth tables (`user`, `session`, `account`, `verification`) defined in Drizzle now; `user.role` is customer, owner or admin.
- Photos as base64 text in `venue_photos` (simpler than bytea; fine for the pitch).
- Hold/expiry statuses left out until the payment-deadline feature (phase 1).

## 2026-12-23 Auth implementation
- Better Auth in the Worker (`src/auth.ts`), Drizzle adapter on Neon. Role chosen on `/signin` via cookie `sportsy_role`, applied only at first account creation by a `user.create.before` hook; admin cannot be self-assigned. `nodejs_compat` enabled in `wrangler.toml` (free).

## 2026-12-24 Step 3 approach
- Owner form and public venue page are server-rendered by Hono (plain HTML strings in `src/routes/`, helpers in `src/ui.ts`), with a small inline script for photo resizing. React is kept for the interactive dashboard and slot grid (steps 4 and 6). Easy to swap later.
- One business per owner for now (created with the first venue; subdomain = slug of the venue name). Opening hours are the same all week in the form (stored per weekday); one price per slot (stored as a price rule).

## 2026-12-24 UI direction
- Hammad wants Stitch to decide the visual design (no fixed colors), UI libraries used, and a light/dark theme switch.
- Approved by Hammad 2026-12-24: move interactive screens to React with Tailwind and shadcn/ui (free), built by Vite into static assets served by the Worker. Server-rendered pages stay for SEO until each screen is replaced. Not started. Design is agreed: see `DESIGN.md`; all screens must be built according to it.

## 2026-12-24 Design agreed
- Light theme final (forest green and warm off-white, orange call-to-action). Dark theme neutral grey-black, green only as outline or tint, orange call-to-action. Same brand color family in both themes, theme toggle with a smooth fade.
- Booking flow is three screens: venue page, month calendar with availability rings (people book months ahead), hours as rings grouped Night/Morning/Afternoon/Evening (no scrolling for 24-hour venues). Multi-hour booking is one booking row.
- Rejected earlier options: green-tinted dark background, solid green buttons in dark, blue accent, 4-column chip grid, day-part tabs.
- All screens in the app will be built according to these designs. Details and tokens: `docs/DESIGN.md`.

## 2026-12-25 Booking screens
- Times are Pakistan time (UTC+5, no daylight saving), computed on the server (`src/slots.ts`). A closing time of 00:00 or 23:59 means midnight. Why: the demo is Karachi only; one fixed offset keeps the slot logic simple. Revisit when another time zone is needed.
- Availability is computed per request from bookings in the month (no cache, `no-store`). Why: a booking must show immediately. Cost is small at pitch scale.
- A slot starting now is still bookable; earlier ones show as closed. Dates up to 365 days ahead.
- Unpaid booking requests have no timer in the pitch, so one customer can hold at most 5 at a time. Why: stops one account blocking a venue's calendar. Replaced by the payment deadline in phase 1.
- Booking while signed out redirects to `/signin?next=<path>`; the sign-in page stores it in cookie `sportsy_next` and `/me` returns the person there (only `/v/...` paths accepted). Why: keep the chosen hours through Google sign-in.

## 2026-12-26 Accounts and roles (owner decisions, replaces the role choice on sign-in)
- Guests can browse and book without an account. A guest sees their bookings only until the booked time has passed; signed-in users keep full history.
- Sign-in page no longer asks "customer or venue". Everyone is just a user. A venue is opened from Settings ("Open a venue", asks for the venue details); the person who opens it is its owner. Replaces the `sportsy_role` cookie and the `user.role` choice.
- Every user has a required, unique username (entered at sign-up). Owners invite people by username, with a role.
- Roles: built-in set (templates) plus fully customizable roles per venue.
- Add a sign-out button. Add email + password sign-in (if free) next to Google; username required for both.
- Fallback demo accounts will use email + password.
- Confirmed by Hammad: guest booking takes name + phone; no booking limit for guests; one owner can open several venues, and each venue is charged a fee.
- Open: email verification (needs a domain for a free mail service; skipped for the pitch).

- 2026-12-26 Email sign-in uses Better Auth with PBKDF2 hashing via WebCrypto at 15,000 rounds. Why: free Workers plan gives 10 ms CPU per request and the default scrypt would exceed it; weaker per-guess cost is accepted for the pitch. No email verification until a domain exists.
- 2026-12-26 Usernames: lowercase letters, digits, underscore, 3 to 20 characters, unique, cannot be changed after set. Google users choose it right after first sign-in.

- 2026-12-26 Team permissions are four keys (see bookings, manage bookings, edit venue, manage team); roles are per business and editable, the Owner role is fixed and cannot be given by invitation. Invitations are accepted from the invited person's Settings page. Why: simplest model that matches the owner's request for built-in but fully customizable roles.

## 2026-12-27 Booking and payment rules (owner decisions)
- Unpaid requests expire. Each venue sets a default payment window (for example 4 hours or 2 days); the owner or staff can change the window for one specific booking.
- Flow: the customer requests a slot and it shows as unpaid. Owner and staff see a request with the person's name and phone, contact them, and mark it confirmed once paid. The customer is told the booking is confirmed.
- Customers can cancel or change their booking to another free slot while it is unpaid and inside the payment window. Owners can change or cancel any booking at any time.
- Prices can differ by day and time (for example cheaper by day, dearer on weekends). The database already supports rules per weekday and time range; the owner screen to edit them is still to build.
- After booking, the customer sees the venue's phone and WhatsApp number.
- Open: minimum/maximum booking length and how far ahead people can book; how the customer is notified (see chat of 2026-12-27).

## 2026-12-27: Editing a venue
- Owners can edit anything that does not break existing data: name, area, address, phone, WhatsApp, payment instructions, opening hours, slot length, photos, halls or pitches, published or hidden.
- Changes to hours and slot length are allowed even with future bookings. They apply to new bookings only; existing bookings keep their time and price (bookings store their own start, end and price). Slots that overlap an old booking show as taken.
- Venues are hidden, not deleted (keeps booking history). Halls or pitches with bookings can't be removed, only renamed. Built 2026-12-27.

## 2026-12-28
- Demo accounts (owner and customer, email + password): Hammad creates them himself through the normal sign-up screen. Not built by Claude.
- Registration fee: nothing for now; proper implementation later.
- Pitch flow and failure plan: to be discussed after Hammad's live-site testing and finalization.
- Next: Hammad tests the live site (2026-12-29), then polish.
- 2026-12-28: Google OAuth consent screen published ("In production") by Hammad, with branding links to the live site and `/privacy`. Authorized domain: `sportsy.workers.dev`. To re-check when a real domain is bought.

## 2026-12-29: Halls and venue sites
- Each hall or pitch has its own name, description, facilities and photos, and its own tab on the public page. Prices can be set per hall; a hall without its own prices uses the venue prices. Opening hours stay shared by the venue.
- Venue site customization is the Simple level: logo, tagline, brand color (light theme only; dark keeps the agreed look), cover photo, sections on/off, announcement banner, links. A fuller builder is out of scope for the pitch.
- Navigation: tabs (Home, Search, Bookings, Venues for owners, Account) at the bottom on phones and rounded tabs on desktop. Booking flow pages hide the tab bar and show back and home.
- Creating a venue keeps a draft in the browser until it is submitted.

- 2026-12-29: Brand color option removed (one light design, one dark design for every venue site). Dashboard gets an Insights tab with charts (SVG, no chart library, free-tier friendly).
- 2026-12-29: Page transitions removed; header is sticky on all pages; compact sizing is the standard (14px base).
