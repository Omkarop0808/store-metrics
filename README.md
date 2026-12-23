# store-metrics

A Next.js app that stores real clothing-store order history (May–October 2025) and exposes typed metric functions for merchant Q&A.

## Files

- `data/store-order-history-may-oct-2025.csv` — 28 line items, 19 columns (`2025-05-06` to `2025-10-27`).
- `metrics.md` — Definitions for the 5 merchant metrics.
- `date-rules.md` — Exact calendar-date rules (weeks start Monday).
- `lib/orders.ts` — Typed CSV loader.
- `lib/dates.ts` — Date validation and relative-range resolver (`last_week`, `this_month`, `last_month`, `all_data`).
- `lib/metrics.ts` — Pure metric functions:
  - `returnsByProduct(start, end)`
  - `salesByDay(start, end)`
  - `ordersByDay(start, end)`
  - `averageOrderValue(start, end)`
  - `topProductsByRevenue(start, end)`
- `scripts/try.ts` — CLI runner for testing any date range.
- `app/api/metrics/route.ts` — HTTP API endpoint returning all metrics or a single metric.

## Run locally

```bash
npm install
npx tsx scripts/try.ts 2025-10-20 2025-10-26
npm run dev
```
