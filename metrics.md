# Store Metrics Specification

Source dataset: [`data/store-order-history-may-oct-2025.csv`](data/store-order-history-may-oct-2025.csv) (28 line items, 19 columns, spanning `2025-05-06` to `2025-10-27`).

These are the **5 core metrics** a merchant can ask about. Every metric function in [`lib/metrics.ts`](lib/metrics.ts) accepts `(start: string, end: string)` in `YYYY-MM-DD` format (inclusive) and reads directly from the order CSV.

---

## 1. Returns by Product — `returnsByProduct(start, end)`
- **Merchant question:** *"Which products had the most returns or refunds last week?"*
- **Date filter:** `return_date` within `[start, end]` (inclusive), with `returned === true`.
  - *Why `return_date` instead of `order_date`?* Returns often happen weeks after purchase (e.g. `#1188` ordered `2025-05-27`, returned `2025-07-08`; `#2402` ordered `2025-10-02`, returned `2025-10-21`). Filtering by `return_date` accurately reflects refund impact during the requested period.
- **Fields returned:** `productId`, `productTitle`, `productCategory`, `returnCount`, `returnedUnits`, `refundTotal` (sum of `refund_amount`, not `line_total`, to handle partial refunds like `#2214`), `reasons` (count per `return_reason`), `orderIds`.

## 2. Sales by Day — `salesByDay(start, end)`
- **Merchant question:** *"How did daily sales and refunds look last week?"*
- **Date filter:** Orders filtered by `order_date` in `[start, end]`; refunds attributed to `return_date` in `[start, end]`.
- **Fields returned (per day):** `date`, `grossSales` (sum of `line_total`), `discounts` (sum of `discount_amount`), `refunds` (sum of `refund_amount` where `return_date === date`), `netSales` (`grossSales - refunds`), `orderCount` (distinct `order_id`), `unitsSold` (sum of `quantity`).

## 3. Orders by Day — `ordersByDay(start, end)`
- **Merchant question:** *"How many orders came in each day, from which channels, and were they fulfilled?"*
- **Date filter:** `order_date` within `[start, end]` (inclusive).
- **Important grain rule:** The CSV has one row per **line item**, so multi-item orders (e.g. `#1047`, `#2402`, `#2988`, `#3149`) appear twice. Orders are deduplicated by `order_id`.
- **Fields returned (per day):** `date`, `orderCount`, `newCustomerOrders`, `repeatCustomerOrders`, `byChannel`, `byFulfillmentStatus`.

## 4. Average Order Value — `averageOrderValue(start, end)`
- **Merchant question:** *"What was my average order value this month?"*
- **Date filter:** `order_date` within `[start, end]` (inclusive).
- **Formula:**
  - `grossAov = sum(line_total) / distinct(order_id)`
  - `netAov = (sum(line_total) - sum(refund_amount on those orders)) / distinct(order_id)`
- **Fields returned:** `orderCount`, `grossSales`, `refundsOnOrders`, `netSales`, `discounts`, `totalUnits`, `grossAov`, `netAov`, `averageUnitsPerOrder`.

## 5. Top Products by Revenue — `topProductsByRevenue(start, end)`
- **Merchant question:** *"What are my best-selling products by revenue?"*
- **Date filter:** `order_date` within `[start, end]` (inclusive).
- **Fields returned (sorted by `grossRevenue` desc):** `productId`, `productTitle`, `productCategory`, `grossRevenue` (sum of `line_total`), `discounts`, `refundsOnOrders`, `netRevenue`, `unitsSold`, `orderCount`, `returnedUnits`.

## 6. Repeat Customer Share — `repeatCustomerShare(start, end)`
- **Merchant question:** *"Are repeat customers growing or not? What % of orders are from returning customers?"*
- **Date filter:** `order_date` within `[start, end]` (inclusive).
- **Grain rule:** Deduplicates multi-item orders by `order_id` and unique buyers by `customer_id`.
- **Fields returned:** `totalOrders`, `repeatOrders`, `newOrders`, `repeatOrderSharePct`, `totalCustomers`, `repeatCustomers`, `newCustomers`, `repeatCustomerSharePct`, `customersWithMultipleOrdersInRange`.
