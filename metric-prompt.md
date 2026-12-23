# Metric Build Prompt

Build the merchant metrics layer in this Next.js (`store-metrics`) repo using the real order history CSV at:

`data/store-order-history-may-oct-2025.csv` (28 line items, 19 columns, `2025-05-06` to `2025-10-27`).

## Metrics to implement

Write **one typed TypeScript function per metric** in `lib/metrics.ts`, matching the definitions in `metrics.md`. Each function takes `(start: string, end: string)` as inclusive `YYYY-MM-DD` calendar dates and reads directly from `data/store-order-history-may-oct-2025.csv`:

- `returnsByProduct`
- `salesByDay`
- `ordersByDay`
- `averageOrderValue`
- `topProductsByRevenue`

## Rules to follow

1. **Follow `date-rules.md`:**
   - All dates are inclusive `YYYY-MM-DD` strings compared in UTC/lexical order.
   - Weeks start **Monday** and end **Sunday** (ISO-8601).
   - Default reference date is **`2025-10-27`** (latest date in the CSV).
   - **Last week** = most recent complete Monday–Sunday week strictly before the reference date's week (`2025-10-20` to `2025-10-26`).
   - **This month** = 1st day of the reference date's month through the reference date (`2025-10-01` to `2025-10-27`).
   - **Last month** = 1st through last calendar day of the previous month (`2025-09-01` to `2025-09-30`).
2. **Filter returns on `return_date`:**
   - `returnsByProduct(start, end)` filters rows where `returned === true` and `return_date` is within `[start, end]`.
   - `salesByDay(start, end)` buckets `grossSales`, `discounts`, `unitsSold`, and distinct `orderCount` by `order_date`, and buckets `refunds` by `return_date`.
3. **Deduplicate orders by `order_id`:**
   - The CSV has one row per **line item**, so multi-item orders appear more than once. Deduplicate by `order_id` whenever counting orders (`ordersByDay`, `salesByDay`, `averageOrderValue`, `topProductsByRevenue`).
4. **Use `refund_amount` for refunds:**
   - Always sum `refund_amount` (never `line_total`) so partial refunds like order `#2214` (`line_total: 143.10`, `refund_amount: 128.79`) are exact.
5. **Revenue & rounding:**
   - `topProductsByRevenue(start, end)` ranks on `grossRevenue` (`sum(line_total)`) descending with `unitsSold` descending as tie-breaker, and includes `netRevenue` (`grossRevenue - refundsOnOrders`) alongside it.
   - Round all currency values to 2 decimal places and reject invalid date strings or `start > end`.

## Verification

Run:
- `npx tsx scripts/try.ts 2025-10-20 2025-10-26`
- `npm run typecheck`
- `npm run build`
