import { inRange, isValidIsoDate } from "./dates";
import { loadOrders, type FulfillmentStatus, type OrderLineItem } from "./orders";

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function assertRange(start: string, end: string): void {
  if (!isValidIsoDate(start) || !isValidIsoDate(end)) {
    throw new Error(`Invalid date range: start="${start}", end="${end}" (expected YYYY-MM-DD)`);
  }
  if (start > end) {
    throw new Error(`Start date "${start}" must be on or before end date "${end}"`);
  }
}

export interface ProductReturnMetric {
  productId: string;
  productTitle: string;
  productCategory: string;
  returnCount: number;
  returnedUnits: number;
  refundTotal: number;
  reasons: Record<string, number>;
  orderIds: string[];
}

export function returnsByProduct(start: string, end: string): ProductReturnMetric[] {
  assertRange(start, end);
  const rows = loadOrders().filter(
    (o) => o.returned && o.returnDate !== null && inRange(o.returnDate, start, end)
  );

  const byProduct = new Map<string, ProductReturnMetric>();

  for (const row of rows) {
    const existing = byProduct.get(row.productId) ?? {
      productId: row.productId,
      productTitle: row.productTitle,
      productCategory: row.productCategory,
      returnCount: 0,
      returnedUnits: 0,
      refundTotal: 0,
      reasons: {},
      orderIds: [],
    };

    const reason = row.returnReason ?? "Unspecified";
    const nextReasons = {
      ...existing.reasons,
      [reason]: (existing.reasons[reason] ?? 0) + 1,
    };
    const nextOrderIds = existing.orderIds.includes(row.orderId)
      ? existing.orderIds
      : [...existing.orderIds, row.orderId];

    byProduct.set(row.productId, {
      ...existing,
      returnCount: existing.returnCount + 1,
      returnedUnits: existing.returnedUnits + row.quantity,
      refundTotal: round2(existing.refundTotal + row.refundAmount),
      reasons: nextReasons,
      orderIds: nextOrderIds,
    });
  }

  return Array.from(byProduct.values()).sort(
    (a, b) => b.refundTotal - a.refundTotal || b.returnedUnits - a.returnedUnits
  );
}

export interface DailySalesMetric {
  date: string;
  grossSales: number;
  discounts: number;
  refunds: number;
  netSales: number;
  orderCount: number;
  unitsSold: number;
}

export function salesByDay(start: string, end: string): DailySalesMetric[] {
  assertRange(start, end);
  const allRows = loadOrders();

  const orderRows = allRows.filter((o) => inRange(o.orderDate, start, end));
  const returnRows = allRows.filter(
    (o) => o.returned && o.returnDate !== null && inRange(o.returnDate, start, end)
  );

  const dayMap = new Map<
    string,
    {
      grossSales: number;
      discounts: number;
      refunds: number;
      orderIds: Set<string>;
      unitsSold: number;
    }
  >();

  const ensureDay = (date: string) => {
    let entry = dayMap.get(date);
    if (!entry) {
      entry = {
        grossSales: 0,
        discounts: 0,
        refunds: 0,
        orderIds: new Set<string>(),
        unitsSold: 0,
      };
      dayMap.set(date, entry);
    }
    return entry;
  };

  for (const row of orderRows) {
    const entry = ensureDay(row.orderDate);
    entry.grossSales += row.lineTotal;
    entry.discounts += row.discountAmount;
    entry.orderIds.add(row.orderId);
    entry.unitsSold += row.quantity;
  }

  for (const row of returnRows) {
    if (!row.returnDate) continue;
    const entry = ensureDay(row.returnDate);
    entry.refunds += row.refundAmount;
  }

  return Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, entry]) => ({
      date,
      grossSales: round2(entry.grossSales),
      discounts: round2(entry.discounts),
      refunds: round2(entry.refunds),
      netSales: round2(entry.grossSales - entry.refunds),
      orderCount: entry.orderIds.size,
      unitsSold: entry.unitsSold,
    }));
}

export interface DailyOrdersMetric {
  date: string;
  orderCount: number;
  newCustomerOrders: number;
  repeatCustomerOrders: number;
  byChannel: Record<string, number>;
  byFulfillmentStatus: Record<FulfillmentStatus, number>;
}

const FULFILLMENT_RANK: Record<FulfillmentStatus, number> = {
  unfulfilled: 0,
  partially_fulfilled: 1,
  fulfilled: 2,
};

function summarizeOrderStatus(items: OrderLineItem[]): FulfillmentStatus {
  const statuses = new Set(items.map((item) => item.fulfillmentStatus));
  if (statuses.size === 1) {
    return items[0].fulfillmentStatus;
  }
  if (statuses.has("partially_fulfilled")) return "partially_fulfilled";
  if (statuses.has("fulfilled") && statuses.has("unfulfilled")) {
    return "partially_fulfilled";
  }
  return items.sort(
    (a, b) => FULFILLMENT_RANK[a.fulfillmentStatus] - FULFILLMENT_RANK[b.fulfillmentStatus]
  )[0].fulfillmentStatus;
}

export function ordersByDay(start: string, end: string): DailyOrdersMetric[] {
  assertRange(start, end);
  const rows = loadOrders().filter((o) => inRange(o.orderDate, start, end));

  const ordersMap = new Map<string, OrderLineItem[]>();
  for (const row of rows) {
    const existing = ordersMap.get(row.orderId) ?? [];
    ordersMap.set(row.orderId, [...existing, row]);
  }

  const dayMap = new Map<string, DailyOrdersMetric>();

  for (const items of ordersMap.values()) {
    const first = items[0];
    const orderStatus = summarizeOrderStatus(items);
    const existing = dayMap.get(first.orderDate) ?? {
      date: first.orderDate,
      orderCount: 0,
      newCustomerOrders: 0,
      repeatCustomerOrders: 0,
      byChannel: {},
      byFulfillmentStatus: {
        fulfilled: 0,
        partially_fulfilled: 0,
        unfulfilled: 0,
      },
    };

    dayMap.set(first.orderDate, {
      ...existing,
      orderCount: existing.orderCount + 1,
      newCustomerOrders: existing.newCustomerOrders + (first.isRepeatCustomer ? 0 : 1),
      repeatCustomerOrders: existing.repeatCustomerOrders + (first.isRepeatCustomer ? 1 : 0),
      byChannel: {
        ...existing.byChannel,
        [first.salesChannel]: (existing.byChannel[first.salesChannel] ?? 0) + 1,
      },
      byFulfillmentStatus: {
        ...existing.byFulfillmentStatus,
        [orderStatus]: existing.byFulfillmentStatus[orderStatus] + 1,
      },
    });
  }

  return Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export interface AverageOrderValueMetric {
  start: string;
  end: string;
  orderCount: number;
  grossSales: number;
  discounts: number;
  refundsOnOrders: number;
  netSales: number;
  totalUnits: number;
  grossAov: number;
  netAov: number;
  averageUnitsPerOrder: number;
}

export function averageOrderValue(start: string, end: string): AverageOrderValueMetric {
  assertRange(start, end);
  const rows = loadOrders().filter((o) => inRange(o.orderDate, start, end));

  const orderIds = new Set(rows.map((r) => r.orderId));
  const orderCount = orderIds.size;
  const grossSales = round2(rows.reduce((sum, r) => sum + r.lineTotal, 0));
  const discounts = round2(rows.reduce((sum, r) => sum + r.discountAmount, 0));
  const refundsOnOrders = round2(rows.reduce((sum, r) => sum + r.refundAmount, 0));
  const netSales = round2(grossSales - refundsOnOrders);
  const totalUnits = rows.reduce((sum, r) => sum + r.quantity, 0);

  return {
    start,
    end,
    orderCount,
    grossSales,
    discounts,
    refundsOnOrders,
    netSales,
    totalUnits,
    grossAov: orderCount > 0 ? round2(grossSales / orderCount) : 0,
    netAov: orderCount > 0 ? round2(netSales / orderCount) : 0,
    averageUnitsPerOrder: orderCount > 0 ? round2(totalUnits / orderCount) : 0,
  };
}

export interface TopProductRevenueMetric {
  productId: string;
  productTitle: string;
  productCategory: string;
  grossRevenue: number;
  discounts: number;
  refundsOnOrders: number;
  netRevenue: number;
  unitsSold: number;
  orderCount: number;
  returnedUnits: number;
}

export function topProductsByRevenue(start: string, end: string): TopProductRevenueMetric[] {
  assertRange(start, end);
  const rows = loadOrders().filter((o) => inRange(o.orderDate, start, end));

  const productMap = new Map<
    string,
    {
      productId: string;
      productTitle: string;
      productCategory: string;
      grossRevenue: number;
      discounts: number;
      refundsOnOrders: number;
      unitsSold: number;
      orderIds: Set<string>;
      returnedUnits: number;
    }
  >();

  for (const row of rows) {
    let entry = productMap.get(row.productId);
    if (!entry) {
      entry = {
        productId: row.productId,
        productTitle: row.productTitle,
        productCategory: row.productCategory,
        grossRevenue: 0,
        discounts: 0,
        refundsOnOrders: 0,
        unitsSold: 0,
        orderIds: new Set<string>(),
        returnedUnits: 0,
      };
      productMap.set(row.productId, entry);
    }

    entry.grossRevenue += row.lineTotal;
    entry.discounts += row.discountAmount;
    entry.refundsOnOrders += row.refundAmount;
    entry.unitsSold += row.quantity;
    entry.orderIds.add(row.orderId);
    if (row.returned) {
      entry.returnedUnits += row.quantity;
    }
  }

  return Array.from(productMap.values())
    .map((entry) => ({
      productId: entry.productId,
      productTitle: entry.productTitle,
      productCategory: entry.productCategory,
      grossRevenue: round2(entry.grossRevenue),
      discounts: round2(entry.discounts),
      refundsOnOrders: round2(entry.refundsOnOrders),
      netRevenue: round2(entry.grossRevenue - entry.refundsOnOrders),
      unitsSold: entry.unitsSold,
      orderCount: entry.orderIds.size,
      returnedUnits: entry.returnedUnits,
    }))
    .sort((a, b) => b.grossRevenue - a.grossRevenue || b.unitsSold - a.unitsSold);
}

export interface RepeatCustomerShareMetric {
  start: string;
  end: string;
  totalOrders: number;
  repeatOrders: number;
  newOrders: number;
  repeatOrderSharePct: number;
  totalCustomers: number;
  repeatCustomers: number;
  newCustomers: number;
  repeatCustomerSharePct: number;
  customersWithMultipleOrdersInRange: number;
}

export function repeatCustomerShare(
  start: string,
  end: string
): RepeatCustomerShareMetric {
  assertRange(start, end);
  const rows = loadOrders().filter((o) => inRange(o.orderDate, start, end));

  const seenOrders = new Map<string, { customerId: string; isRepeat: boolean }>();
  for (const row of rows) {
    if (!seenOrders.has(row.orderId)) {
      seenOrders.set(row.orderId, {
        customerId: row.customerId,
        isRepeat: row.isRepeatCustomer,
      });
    }
  }

  let repeatOrders = 0;
  let newOrders = 0;
  const ordersPerCustomer = new Map<string, number>();
  const repeatCustomerIds = new Set<string>();

  for (const order of seenOrders.values()) {
    if (order.isRepeat) {
      repeatOrders += 1;
      repeatCustomerIds.add(order.customerId);
    } else {
      newOrders += 1;
    }
    ordersPerCustomer.set(
      order.customerId,
      (ordersPerCustomer.get(order.customerId) ?? 0) + 1
    );
  }

  const totalOrders = seenOrders.size;
  const totalCustomers = ordersPerCustomer.size;
  const repeatCustomers = repeatCustomerIds.size;
  const newCustomers = totalCustomers - repeatCustomers;
  const customersWithMultipleOrdersInRange = Array.from(
    ordersPerCustomer.values()
  ).filter((count) => count >= 2).length;

  return {
    start,
    end,
    totalOrders,
    repeatOrders,
    newOrders,
    repeatOrderSharePct:
      totalOrders > 0 ? round2((repeatOrders / totalOrders) * 100) : 0,
    totalCustomers,
    repeatCustomers,
    newCustomers,
    repeatCustomerSharePct:
      totalCustomers > 0 ? round2((repeatCustomers / totalCustomers) * 100) : 0,
    customersWithMultipleOrdersInRange,
  };
}

export function getAllMetrics(start: string, end: string) {
  return {
    range: { start, end },
    returnsByProduct: returnsByProduct(start, end),
    salesByDay: salesByDay(start, end),
    ordersByDay: ordersByDay(start, end),
    averageOrderValue: averageOrderValue(start, end),
    topProductsByRevenue: topProductsByRevenue(start, end),
    repeatCustomerShare: repeatCustomerShare(start, end),
  };
}
