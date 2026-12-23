import {
  averageOrderValue,
  ordersByDay,
  repeatCustomerShare,
  returnsByProduct,
  salesByDay,
  topProductsByRevenue,
} from "./metrics";

export type MetricToolName =
  | "returnsByProduct"
  | "salesByDay"
  | "ordersByDay"
  | "averageOrderValue"
  | "topProductsByRevenue"
  | "repeatCustomerShare";

export interface OpenRouterToolDefinition {
  type: "function";
  function: {
    name: MetricToolName;
    description: string;
    parameters: {
      type: "object";
      properties: {
        start: { type: "string"; description: string };
        end: { type: "string"; description: string };
      };
      required: ["start", "end"];
      additionalProperties: false;
    };
  };
}

const DATE_PARAMS = {
  type: "object" as const,
  properties: {
    start: {
      type: "string" as const,
      description:
        "Inclusive start date in YYYY-MM-DD format (weeks start Monday; reference date is 2025-10-27).",
    },
    end: {
      type: "string" as const,
      description:
        "Inclusive end date in YYYY-MM-DD format (weeks end Sunday; reference date is 2025-10-27).",
    },
  },
  required: ["start", "end"] as ["start", "end"],
  additionalProperties: false as const,
};

/**
 * Tool definitions written in merchants' words (see tools.md)
 * for OpenRouter / OpenAI-compatible function calling.
 */
export const METRIC_TOOLS: OpenRouterToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "returnsByProduct",
      description:
        "Use when a merchant asks which products got returned, how many items came back, why customers returned them (e.g., too small, too large, defective, changed mind), or how much money was refunded per product. Filters on return_date using actual refund_amount.",
      parameters: DATE_PARAMS,
    },
  },
  {
    type: "function",
    function: {
      name: "salesByDay",
      description:
        "Use when a merchant asks how sales looked day by day, daily revenue, discounts, how much went out in refunds, or net sales after refunds. Orders bucket on order_date; refunds bucket on return_date.",
      parameters: DATE_PARAMS,
    },
  },
  {
    type: "function",
    function: {
      name: "ordersByDay",
      description:
        "Use when a merchant asks how many orders came in each day, which sales channels drove orders (Online Store, Shop app, Point of Sale, Instagram), which orders are fulfilled or unfulfilled, or how many orders were from repeat vs. new buyers. Deduplicates multi-item orders by order_id.",
      parameters: DATE_PARAMS,
    },
  },
  {
    type: "function",
    function: {
      name: "averageOrderValue",
      description:
        "Use when a merchant asks for average order value (AOV), how much customers spend per order on average, net AOV after refunds, or average items per order in a period. Deduplicates by order_id.",
      parameters: DATE_PARAMS,
    },
  },
  {
    type: "function",
    function: {
      name: "topProductsByRevenue",
      description:
        "Use when a merchant asks for best-selling products, top sellers by revenue, which items made the most money, or which products kept their revenue after returns. Ranks by grossRevenue with unitsSold as tie-breaker and includes netRevenue.",
      parameters: DATE_PARAMS,
    },
  },
  {
    type: "function",
    function: {
      name: "repeatCustomerShare",
      description:
        "Use when a merchant asks whether repeat customers are growing, what % of orders are from returning customers, repeat customer share, how many customers came back twice, or whether more people are ordering a 2nd time. Filters on order_date and deduplicates multi-item orders by order_id.",
      parameters: DATE_PARAMS,
    },
  },
];

export function executeMetricTool(
  name: string,
  args: { start?: unknown; end?: unknown }
): unknown {
  const start = typeof args.start === "string" ? args.start : "";
  const end = typeof args.end === "string" ? args.end : "";

  switch (name) {
    case "returnsByProduct":
      return returnsByProduct(start, end);
    case "salesByDay":
      return salesByDay(start, end);
    case "ordersByDay":
      return ordersByDay(start, end);
    case "averageOrderValue":
      return averageOrderValue(start, end);
    case "topProductsByRevenue":
      return topProductsByRevenue(start, end);
    case "repeatCustomerShare":
      return repeatCustomerShare(start, end);
    default:
      throw new Error(`Unknown metric tool: ${name}`);
  }
}
