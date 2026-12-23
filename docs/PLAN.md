# Sportsy plan (condensed)

Current focus: the pitch prototype, see `PITCH.md` (scope and build order) and `FEATURES.md` (all features by phase).

SaaS for sport venues. Businesses pay to register; customers find venues by area and category and book slots.

## Roles
- Individual user: sign up, search, view slots, book, cancel, history.
- Business owner: register and pay, create venues (indoor hall or outdoor ground), set slots and prices, manage bookings, see reports.
- Venue staff (optional): manage daily bookings without billing or settings.
- Platform admin: approve or suspend venues, manage categories and areas, platform reports.

## Surfaces
- Main site: search, venue listings, customer sign-in.
- Business site `<venue>.<domain>`: public venue page with photos, slots, booking.
- Dashboard (business) and admin. Reserved subdomains: www, admin, dashboard, api.

## Onboarding a venue
Sign up and verify, pay registration fee, create profile (name, subdomain, address, area, photos, rules), add venues with category and indoor/ground, set opening hours, slot length and prices, admin approves, goes live.

## Search
Area (city then area) and category (sport type), managed lists. Filters: indoor or ground, date and time, price. Result card: venue, area, category, starting price, next free slot. Later: near me, map.

## Slots and bookings
Units (courts, pitches, halls) each with a schedule: opening hours per weekday, slot length, peak and off-peak prices, blocked times. Flow: pick slot, short hold, confirm, confirmation to both. Double booking prevented by a database exclusion constraint on unit plus time range. Cancellation window set per venue.

## Reports
Business: booking summary (day/week/month), monthly report (bookings, revenue, cancellations, busiest hours), utilisation. Admin: venues registered, registration revenue, bookings by area and category.

## Phases
1. MVP: accounts, registration payment, venue profiles, slots and schedules, area and category search, booking and cancellation, basic totals.
2. Business tools: per-business subdomain sites, monthly reports, staff accounts, email and SMS notifications.
3. Growth: online booking payments, near me and map search, reviews, promotions.

## Open questions
Fee model and amount, launch city, domain (to buy later), payment gateway. Decided: customers pay the venue directly and the owner confirms payment.
