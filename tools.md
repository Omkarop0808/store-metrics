# Merchant Metric Tools

These descriptions are written in **merchants' words** so the connected OpenRouter model picks the right metric function for every question. Every tool takes exact inclusive `YYYY-MM-DD` dates (`start`, `end`) following [`date-rules.md`](date-rules.md) (default reference date `2025-10-27`, Monday).

---

## 1. `returnsByProduct`
- **When to call:** A store owner asks *"What got returned?"*, *"Which jackets or products are people sending back?"*, *"Why are items being returned?"*, *"How much did we refund on each product?"*, or *"What's causing our refunds?"*
- **Filters on:** `return_date` (when the return actually happened and money went back).
- **Returns:** Per product — number of returns, units returned, total refunded (`refund_amount`), counts by return reason (`Too small`, `Too large`, `Defective`, `Changed mind`, `Not as pictured`), and `orderIds`.

## 2. `salesByDay`
- **When to call:** A store owner asks *"How were daily sales?"*, *"Show me sales day by day"*, *"Did we make or lose money each day after refunds?"*, *"How much went out in refunds?"*, or *"How did revenue ramp up this week?"*
- **Filters on:** `order_date` for `grossSales`, `discounts`, `unitsSold`, and `orderCount`; `return_date` for `refunds`.
- **Returns:** Per day — `grossSales`, `discounts`, `refunds`, `netSales` (`grossSales - refunds`), `orderCount`, and `unitsSold`.

## 3. `ordersByDay`
- **When to call:** A store owner asks *"How many orders came in each day?"*, *"Which channels are orders coming from (Online Store, Shop app, Point of Sale, Instagram)?"*, *"How many orders are still unfulfilled?"*, or *"How many orders were from repeat vs. new buyers?"*
- **Filters on:** `order_date`, deduplicated by `order_id` (multi-item orders count once).
- **Returns:** Per day — `orderCount`, `newCustomerOrders`, `repeatCustomerOrders`, `byChannel`, and `byFulfillmentStatus`.

## 4. `averageOrderValue`
- **When to call:** A store owner asks *"What's my average order value (AOV)?"*, *"How much does a customer spend per order on average?"*, *"What's my net AOV after refunds?"*, or *"How many items per order do shoppers buy?"*
- **Filters on:** `order_date`, deduplicated by `order_id`.
- **Returns:** `orderCount`, `grossSales`, `discounts`, `refundsOnOrders`, `netSales`, `totalUnits`, `grossAov`, `netAov`, and `averageUnitsPerOrder`.

## 5. `topProductsByRevenue`
- **When to call:** A store owner asks *"What are my best-selling products?"*, *"Which products brought in the most money?"*, *"What's selling the most?"*, or *"Which items actually kept their revenue after returns?"*
- **Filters on:** `order_date`, ranked by `grossRevenue` (`sum(line_total)`) descending with `unitsSold` as tie-breaker.
- **Returns:** Per product — `grossRevenue`, `discounts`, `refundsOnOrders`, `netRevenue`, `unitsSold`, `orderCount`, and `returnedUnits`.

## 6. `repeatCustomerShare`
- **When to call:** A store owner asks *"are repeat customers growing or not"*, *"what % of orders are from returning customers"*, *"repeat customer share by month"*, *"how many customers came back twice"*, or *"are more ppl ordering a 2nd time"*.
- **Filters on:** `order_date`, deduplicating multi-item orders by `order_id` and customers by `customer_id`.
- **Returns:** `totalOrders`, `repeatOrders`, `newOrders`, `repeatOrderSharePct`, `totalCustomers`, `repeatCustomers`, `newCustomers`, `repeatCustomerSharePct`, and `customersWithMultipleOrdersInRange`.
