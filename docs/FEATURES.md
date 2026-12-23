# Features

Source of truth for what we are building. Keep this file updated whenever a feature is added, changed or moved to another phase. (A copy exists as the Claude doc "Sportsy features"; if they differ, this file wins.)

The exact pitch scope, build order and what is faked are in `PITCH.md`.

Phase key: P = pitch prototype, 1 = MVP, 2 = business tools, 3 = growth.

| Feature | For | Phase |
| --- | --- | --- |
| Search by area, sport, indoor or ground | Customer | P |
| Filters for date, time and price | Customer | P |
| Venue page with photos, facilities, rules and slot grid | Customer | P |
| Book and cancel a slot | Customer | P |
| Sign up and log in with Google (as customer or venue owner) | Customer | P |
| My bookings | Customer | 1 |
| Reminders by email or SMS | Customer | 2 |
| Pay online through a gateway | Customer | 3 |
| Reviews and ratings | Customer | 3 |
| Map and "near me" search | Customer | 3 |
| Favourites and repeat booking | Customer | 3 |
| Owner sign-up with Google | Business owner | P |
| Upload venue photos (stored in the database for now) | Business owner | P |
| Public page for each venue (at /v/name until a domain exists) | Business owner | P |
| Registration fee shown | Business owner | 1 |
| Pay the registration fee | Business owner | 1 |
| Create venues (indoor or ground) with units such as courts | Business owner | P |
| Set hours, slot length and prices, including peak and off-peak | Business owner | P |
| Block slots and dates | Business owner | P |
| See and manage bookings, mark payment received | Business owner | P |
| Totals and revenue | Business owner | P |
| Monthly report as PDF or email | Business owner | 2 |
| Own subdomain page | Business owner | 2 |
| Staff accounts | Business owner | 2 |
| Manual and walk-in bookings | Business owner | 2 |
| Promotions and discount codes | Business owner | 3 |
| Approve or suspend venues | Admin | 1 |
| Manage sports and areas | Admin | 1 |
| Platform totals: venues, bookings, registration revenue | Admin | 1 |
| Double-booking protection | Platform | P |
| Expiring slot holds | Platform | 1 |
| Notifications by email and SMS | Platform | 2 |

## Booking and payment rules
Customers pay the venue directly; Sportsy earns only the registration fee. A slot is confirmed only after the venue confirms the payment.
1. Customer picks a slot and the app holds it.
2. Customer pays the venue (bank, Easypaisa, JazzCash or Raast) using the details on the venue page.
3. Owner sees the booking in the dashboard and clicks "payment received".
4. Booking becomes confirmed and both sides are notified.
5. If the owner does not confirm payment within the deadline, the slot is released automatically.

States: held, awaiting payment, confirmed, expired. Each venue sets its own payment deadline and cancellation window. Later upgrades: proof upload, advance deposits, the venue's own gateway account.

## Pitch decisions
Agreed 2026-12-23, details in `PITCH.md`: audience is venue owners only; Google sign-in with two roles; photos stored in the database for now; no domain yet, so venue pages at `/v/name`; phone-first; payment deadline, my bookings, admin screen and registration fee are dropped for the pitch. City and sports for demo data are assumed (Karachi; futsal, cricket, badminton, padel) until confirmed.
