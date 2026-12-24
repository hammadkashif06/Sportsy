# Stitch prompts (screens designed by Hammad in Stitch)

Export each screen as HTML and give it to Claude to wire into the existing pages (`src/routes/`, `src/ui.ts`). Logic stays; only markup and styling change. Mobile first, phone width.

## Shared style (use for every screen)
Sportsy: a mobile-first app for booking cricket venues in Karachi (indoor halls and outdoor grounds). Design it your own way: you choose colors, typography and layout. It must support both light and dark themes, with a theme toggle. Use realistic Karachi venue names and prices in PKR.

## 1. Landing
Home screen: Sportsy logo, a headline about booking cricket indoors and grounds in Karachi, a search box (area, indoor or ground), featured venue cards, and a "List your venue" button for owners.

## 2. Search results
Search results with filters (area, indoor or ground, date and time, price) and venue cards showing photo, name, area, type, price per slot and next free time.

## 3. Venue page
Venue page: photo gallery, name, tags, price and hours, address and phone, how to pay, and a clear "Book a slot" section.

## 4. Slot picker
Slot picker on the venue page: date strip, pitch tabs, time slots as chips in free, booked and blocked states, a sticky "Book" bar with the selected slot and price.

## 5. Owner dashboard
Owner dashboard: today's bookings, total bookings and revenue, bookings awaiting payment with a "Payment received" button, and a quick way to block a slot.
