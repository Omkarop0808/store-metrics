import { NextRequest, NextResponse } from "next/server";
import {
  DEFAULT_REFERENCE_DATE,
  isValidIsoDate,
  resolveRelativeRange,
  type RelativeRangePreset,
} from "@/lib/dates";
import {
  averageOrderValue,
  getAllMetrics,
  ordersByDay,
  repeatCustomerShare,
  returnsByProduct,
  salesByDay,
  topProductsByRevenue,
} from "@/lib/metrics";

const PRESETS = new Set<RelativeRangePreset>([
  "last_week",
  "this_month",
  "last_month",
  "all_data",
]);

export function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const presetParam = params.get("preset") as RelativeRangePreset | null;
    const metricParam = params.get("metric");
    const refParam = params.get("referenceDate") ?? DEFAULT_REFERENCE_DATE;

    let start = params.get("start");
    let end = params.get("end");

    if (presetParam && PRESETS.has(presetParam)) {
      const resolved = resolveRelativeRange(presetParam, refParam);
      start = resolved.start;
      end = resolved.end;
    }

    if (!start || !end) {
      const fallback = resolveRelativeRange("last_week", refParam);
      start = start ?? fallback.start;
      end = end ?? fallback.end;
    }

    if (!isValidIsoDate(start) || !isValidIsoDate(end)) {
      return NextResponse.json(
        { error: "Dates must use YYYY-MM-DD format." },
        { status: 400 }
      );
    }

    if (start > end) {
      return NextResponse.json(
        { error: "start date must be on or before end date." },
        { status: 400 }
      );
    }

    switch (metricParam) {
      case "returnsByProduct":
        return NextResponse.json({
          metric: "returnsByProduct",
          range: { start, end },
          data: returnsByProduct(start, end),
        });
      case "salesByDay":
        return NextResponse.json({
          metric: "salesByDay",
          range: { start, end },
          data: salesByDay(start, end),
        });
      case "ordersByDay":
        return NextResponse.json({
          metric: "ordersByDay",
          range: { start, end },
          data: ordersByDay(start, end),
        });
      case "averageOrderValue":
        return NextResponse.json({
          metric: "averageOrderValue",
          range: { start, end },
          data: averageOrderValue(start, end),
        });
      case "topProductsByRevenue":
        return NextResponse.json({
          metric: "topProductsByRevenue",
          range: { start, end },
          data: topProductsByRevenue(start, end),
        });
      case "repeatCustomerShare":
        return NextResponse.json({
          metric: "repeatCustomerShare",
          range: { start, end },
          data: repeatCustomerShare(start, end),
        });
      default:
        return NextResponse.json(getAllMetrics(start, end));
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to compute metrics";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
