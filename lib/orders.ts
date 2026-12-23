import fs from "node:fs";
import path from "node:path";

export type FulfillmentStatus = "fulfilled" | "partially_fulfilled" | "unfulfilled";

export interface OrderLineItem {
  orderId: string;
  lineItemId: string;
  orderDate: string;
  customerId: string;
  isRepeatCustomer: boolean;
  productId: string;
  productTitle: string;
  productCategory: string;
  variant: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  lineTotal: number;
  salesChannel: string;
  fulfillmentStatus: FulfillmentStatus;
  returned: boolean;
  returnDate: string | null;
  returnReason: string | null;
  refundAmount: number;
}

const DEFAULT_CSV_PATH = path.join(
  process.cwd(),
  "data",
  "store-order-history-may-oct-2025.csv"
);

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      values.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  values.push(current);
  return values;
}

export function loadOrders(csvPath: string = DEFAULT_CSV_PATH): OrderLineItem[] {
  const raw = fs.readFileSync(csvPath, "utf8");
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (lines.length < 2) {
    return [];
  }

  const headers = parseCsvLine(lines[0]);
  const index = (name: string): number => {
    const idx = headers.indexOf(name);
    if (idx === -1) {
      throw new Error(`Missing required CSV column: ${name}`);
    }
    return idx;
  };

  const col = {
    orderId: index("order_id"),
    lineItemId: index("line_item_id"),
    orderDate: index("order_date"),
    customerId: index("customer_id"),
    isRepeatCustomer: index("is_repeat_customer"),
    productId: index("product_id"),
    productTitle: index("product_title"),
    productCategory: index("product_category"),
    variant: index("variant"),
    quantity: index("quantity"),
    unitPrice: index("unit_price"),
    discountAmount: index("discount_amount"),
    lineTotal: index("line_total"),
    salesChannel: index("sales_channel"),
    fulfillmentStatus: index("fulfillment_status"),
    returned: index("returned"),
    returnDate: index("return_date"),
    returnReason: index("return_reason"),
    refundAmount: index("refund_amount"),
  };

  return lines.slice(1).map((line) => {
    const cells = parseCsvLine(line);
    const refundRaw = cells[col.refundAmount] ?? "";
    const returnDateRaw = (cells[col.returnDate] ?? "").trim();
    const returnReasonRaw = (cells[col.returnReason] ?? "").trim();

    return {
      orderId: cells[col.orderId],
      lineItemId: cells[col.lineItemId],
      orderDate: cells[col.orderDate],
      customerId: cells[col.customerId],
      isRepeatCustomer: cells[col.isRepeatCustomer] === "true",
      productId: cells[col.productId],
      productTitle: cells[col.productTitle],
      productCategory: cells[col.productCategory],
      variant: cells[col.variant],
      quantity: Number(cells[col.quantity]),
      unitPrice: Number(cells[col.unitPrice]),
      discountAmount: Number(cells[col.discountAmount]),
      lineTotal: Number(cells[col.lineTotal]),
      salesChannel: cells[col.salesChannel],
      fulfillmentStatus: cells[col.fulfillmentStatus] as FulfillmentStatus,
      returned: cells[col.returned] === "true",
      returnDate: returnDateRaw.length > 0 ? returnDateRaw : null,
      returnReason: returnReasonRaw.length > 0 ? returnReasonRaw : null,
      refundAmount: refundRaw.trim().length > 0 ? Number(refundRaw) : 0,
    };
  });
}

export function getDatasetDateBounds(): { minDate: string; maxDate: string } {
  const rows = loadOrders();
  if (rows.length === 0) {
    return { minDate: "2025-05-01", maxDate: "2025-10-31" };
  }
  const dates = rows.flatMap((r) =>
    r.returnDate ? [r.orderDate, r.returnDate] : [r.orderDate]
  );
  dates.sort();
  return { minDate: dates[0], maxDate: dates[dates.length - 1] };
}
