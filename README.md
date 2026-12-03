# Sirdab inbound tracker (concept)

Live demo: https://sirdab-inbound-concept.vercel.app

An inbound screen for the Sirdab customer portal, in Arabic and English. A merchant books a delivery into a warehouse, follows it from the dock through quality check to the racks, and settles count differences before the stock goes live.

Concept build. Sample data. Not affiliated with Sirdab.

## What it does

- **Inbound list.** Inbounds waiting on the merchant come first, with a banner, filters (needs your review, upcoming, at the warehouse, completed) and search by inbound, reference or supplier. On a phone the table becomes cards.
- **Count review.** When the warehouse count differs from the booking, the inbound stops at "Needs your review". The merchant sees what is short, extra and damaged per SKU and how many sellable units will go live. They then either accept the count or ask for a recount with a reason. Every step lands in the activity log, marked as theirs or Sirdab's.
- **Booking.** Choose a warehouse, supplier and SKUs, then a date and a two-hour dock slot. The form checks that:
  - each dock slot takes at most two trucks;
  - nothing arrives on a Friday;
  - storage starts the day after booking;
  - one truck carries one temperature class;
  - the warehouse stores that class.
    Pallets are worked out per SKU.
- **Arabic, right to left.** The whole portal mirrors. Numbers use Arabic-Indic digits and dates stay Gregorian, as on sirdab.co. The language choice is remembered.
- **Warehouse side (demo).** A button records the next step the warehouse team would take, so the full flow can be walked through: on the way, arrived, quality check, counted, received, put away.

## Stack

Next.js 15 (static export), React 19, TypeScript in strict mode, and CSS Modules using logical properties for right-to-left. Tested with Vitest and Testing Library for the domain rules, and Playwright for the flows on desktop and phone in both languages. GitHub Actions runs format, lint, typecheck, unit tests with coverage, build and end-to-end tests.

```
src/domain   inbound lifecycle, discrepancy maths, dock slots, booking checks (pure, tested)
src/i18n     Arabic and English dictionaries, number and date formatting
src/components  shell, list, detail with review, booking form
e2e          Playwright flows
```

## Run it

```
npm install
npm run dev          # http://localhost:4650
npm test             # unit tests
npm run build && npm run test:e2e
```

Add `?lang=ar` to the URL to open in Arabic.
