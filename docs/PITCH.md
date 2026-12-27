# Pitch prototype

Goal: a prototype to pitch to a few venue owners. Audience: venue owners only. Customer-side features only need to work well enough to book a slot. Everything stays on free tiers.

## The demo (about 3 minutes)
1. Owner signs up with Google as "I own a venue".
2. Owner creates a venue: name, sport, area, indoor or ground, hours, slot length, price, photos.
3. The venue's public page is live immediately (at `/v/<venue-slug>` until we own a domain; real `<venue>.<domain>` subdomains later). This is the wow moment: "your website is ready".
4. A customer (second browser or phone) signs up with Google as "customer", searches by area and sport with filters, opens the venue page, picks a free slot and books it.
5. Back on the owner dashboard the booking appears as "awaiting payment". Owner clicks "payment received" and it becomes confirmed. Totals update.
6. Owner blocks a slot, and the customer page shows it as unavailable.

## Must really work
- Google sign-in with two roles chosen at signup: customer or venue owner.
- Owner venue setup with photos (stored in the database for now), hours, slot length and prices.
- Public venue page with photos, details and a live slot grid (free, booked, blocked).
- Search and filters: area, sport, indoor or ground, date and time, price. Seed a few extra venues so results are never empty.
- Booking a slot: goes to "awaiting payment". The same slot can never be double booked (database exclusion constraint).
- Owner dashboard: bookings list, "payment received" button, block a slot, totals for bookings and revenue.
- Phone-first, responsive, clean look with a simple logo and name.

## Simplified or faked
- Payment: venue page shows payment details (bank or wallet); the owner confirms manually. No gateway.
- Fallback demo owner and customer accounts if Google or internet fails: planned, not built (step 7).
- Customer side beyond booking is minimal.

## Dropped for the pitch (see FEATURES.md for later phases)
Payment deadline and automatic slot release, "my bookings" page, admin screen, registration fee page and payment, staff roles, reports, email and SMS, reviews, maps, R2 photo storage, real subdomains.

## Technical decisions for the pitch
- Photos: resized in the browser (about 800 px JPEG, under 150 KB) and stored in Neon, served at `/photos/<id>` with cache headers. Replace with R2 after the pitch; venues will be re-entered then. Why: avoids R2 setup and a possible payment card requirement.
- Venue pages at `/v/<slug>`. `tenantFromHost` in `src/index.ts` already prepares for real subdomains.
- Auth: Better Auth with Google sign-in only. The owner creates Google OAuth credentials in Google Cloud (free); redirect URL is the workers.dev address.
- Roles: user has a platform role (customer, admin); `business_members` links an owner to a business.

## Demo data
Confirmed 2026-12-23: Karachi, cricket only (indoor halls and outdoor grounds).

## Design
Agreed look and booking flow: `DESIGN.md`. Steps 4 to 6 should follow it.

## Build order (tick when done and update STATUS.md)
- [x] 1. Schema (done 2026-12-23, migration `0001_nifty_multiple_man`): areas, categories, venues, venue photos, opening hours and price rules, bookings (with exclusion constraint), users and business_members. Migration via drizzle-kit.
- [x] 2. Auth (done 2026-12-24, tested live by Hammad): Better Auth with Google. Since 2026-12-26: no role choice, usernames, email sign-in, guest booking (not yet live-tested).
- [ ] 3. (built, rebuilt in React 2026-12-26, awaiting live test) Owner venue setup with photo upload and public venue page at `/v/<slug>`.
- [ ] 4. Slot grid and booking flow. Built 2026-12-25 (screens 2 and 3, booking APIs); tick after Hammad's live test.
- [ ] 5. Search page with filters and seed data. Built 2026-12-26 (search, home, 5 demo venues); tick after Hammad's live test.
- [ ] 6. Owner dashboard: bookings, payment received, block slot, totals. Built 2026-12-26 (plus team roles and invitations); tick after Hammad's live test.
- [ ] 7. Demo accounts, polish, phone-first check, rehearse the demo.

## Needs from the owner
- Google OAuth credentials (guided when we reach step 2).

## Booking rules (2026-12-27)
Built: expiry of unpaid requests, per-venue limits, cancel/change by customer, move/cancel/hold by owner, pricing rules editor (`/owner/<slug>/settings`). Needs live testing.
