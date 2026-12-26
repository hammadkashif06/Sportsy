# Design (agreed by Hammad, 2026-12-24)

**Rule: every screen in the app is built to match these screens (light and dark).** Do not invent a different look. New screens must reuse these tokens and the same style (rings, rounded cards, one orange call-to-action). Hammad approves new designs first, from Stitch or from Claude mockups.

Source of the three reference screens (open `Venue`, `Date` and `Time` `.dc.html` for exact markup and colors): `docs/design/`.

Visual reference (all three screens, light and dark): https://claude.ai/artifact/FYdBBX2BZhXahhDL2z6RTu (private to Hammad; if you cannot open it, use the tokens below).

## Principles
- Modern, elegant, very easy to use. Mobile first, then desktop. Light and dark themes with a toggle (default follows the phone setting); fade between themes (about 0.2 s).
- The light theme is final: do not change it. Dark theme is neutral grey-black and almost colorless; green only as outlines or a soft tint around selected things; never solid green buttons.
- One call-to-action color per theme (orange), used for the main action only (Book, Choose time).

## Tokens
| Token | Light | Dark |
|---|---|---|
| background | #F6F2EA | #121212 |
| card / bars | #FFFFFF | #1C1C1E |
| border | #E3DCCD | #2E2E30 |
| text | #1B2A22 | #ECECEC |
| muted text | #5E6B63 | #9A9A9F |
| brand green (selected, rings) | #1D4A35 filled | outline/tint: #34D399 border, #16211C fill, #6EE7B7 text |
| call to action | #E5832F (white text) | #F0903C (text #1A0F05) |
| free slot | white, green border #1D4A35 | #1C1C1E, border #3A3A3C |
| booked slot | #EDE8DC, text #A59D8A, struck through | #171718, text #5C5C60, struck through |
| closed slot | dashed #C9A9A0 | dashed #4A4A4E |
| tag pill | bg #E4EFE8, text #1D4A35 | bg #2A2A2C, text #C9C9CD |
Radii: cards 16px, chips 12px, buttons 14px, round rings for dates and hours. Font: system UI.

## Booking flow (three screens)
1. **Venue page**: photo hero with back and save buttons, floating card with name and tags, price and hours, about, address, how to pay, sticky bar with "Book a slot". Responsive: mobile/tablet = swipe carousel, floating name card, fixed bottom bar; desktop (lg+) = top bar, 4-photo grid, two columns with a sticky booking card on the right. Built in `web/src/pages/VenuePage.tsx`, `components/venue/Gallery.tsx`, `components/TopBar.tsx`.
2. **Pick a date**: month calendar with previous and next arrows (people book months ahead). Each day is a ring that fills as the day gets busier (booked slots divided by total slots; one query per month). Fully booked days are dimmed and not tappable. Selected day: green. Bar shows the date and "Choose time".
3. **Pick the hours**: round rings, one per hour, in four rows: Night (12 am to 6 am), Morning, Afternoon, Evening, six hours each, so even a 24-hour venue needs no scrolling. Only the venue's open hours are shown. States: free, selected, booked (struck through), closed (dashed). Select a start hour, then extend with adjacent free hours only (one booking, one price total). Bar shows hours, range and total, plus "Book".
Hall or pitch choice: chips at the top of screen 3 (decided 2026-12-25); screen 2 counts all halls together, so a day is full only when every hall is full.
Built in `web/src/pages/DatePage.tsx` and `TimePage.tsx` with the shared frame `components/booking/BookingShell.tsx` (phone and tablet: sticky bottom bar; desktop: side card). Tapping rules on screen 3: first tap picks a start; tap the hour next to the choice to extend it (either side); tap the first or last chosen hour to drop it; any other free hour starts a new choice. After "Book" the same screen shows "Request sent" (total, awaiting payment, the venue's payment details).

## Sign-in page (built, `web/src/pages/SignIn.tsx`)
Desktop (1024px and up): split screen, brand panel on the left (deep green in light, neutral #19191A in dark, cricket-ground line art, headline, three benefits) and the form on the right. Mobile and tablet: logo and theme toggle, brand banner, then the form in a centered column (max 420px). Form (no role choice since 2026-12-26): "Continue with Google", then email + password, with a switch between "Welcome back" (sign in) and "Create your account" (full name, username, email, password). After sign-in `/me` sends people without a username to `/username`, otherwise back to the booking they came from or home. Signed-in visitors are redirected away from this page. Other account screens: `/username`, `/settings` (profile, My bookings, Open a venue / My venues, Sign out), `/bookings`.

## Quality bar (Hammad, 2026-12-25)
Every screen must be responsive and look professionally designed: check mobile (390px), tablet (820px) and desktop (1440px) in both themes before pushing. Preview with headless Chrome screenshots of `web/dist` (see HANDOFF.md).

## Implementation notes
- Decided 2026-12-24 (Hammad said yes): React + Tailwind + shadcn/ui (free), built by Vite into static assets served by the Worker, with a light/dark toggle. Existing server-rendered pages stay until each screen is replaced.
- Multi-hour booking is a single `bookings` row with `starts_at` and `ends_at`; the exclusion constraint still prevents overlap.
- Stitch is used by Hammad for extra screens (prompt in `STITCH_PROMPTS.md`); adapt its output to these tokens.
