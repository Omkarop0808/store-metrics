"use client";

import { useEffect, useState } from "react";
import type {
  AverageOrderValueMetric,
  DailyOrdersMetric,
  DailySalesMetric,
  ProductReturnMetric,
  TopProductRevenueMetric,
} from "@/lib/metrics";

interface MetricsPayload {
  range: { start: string; end: string };
  returnsByProduct: ProductReturnMetric[];
  salesByDay: DailySalesMetric[];
  ordersByDay: DailyOrdersMetric[];
  averageOrderValue: AverageOrderValueMetric;
  topProductsByRevenue: TopProductRevenueMetric[];
}

type Preset = "last_week" | "this_month" | "last_month" | "all_data";

const PRESET_LABELS: { id: Preset; label: string; hint: string }[] = [
  { id: "last_week", label: "Last week", hint: "Oct 20 – Oct 26" },
  { id: "this_month", label: "This month", hint: "Oct 1 – Oct 27" },
  { id: "last_month", label: "Last month", hint: "Sep 1 – Sep 30" },
  { id: "all_data", label: "All data", hint: "May – Oct 2025" },
];

function money(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(n);
}

export default function DashboardPage() {
  const [preset, setPreset] = useState<Preset | "custom">("last_week");
  const [start, setStart] = useState("2025-10-20");
  const [end, setEnd] = useState("2025-10-26");
  const [data, setData] = useState<MetricsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const query =
      preset === "custom"
        ? `start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`
        : `preset=${encodeURIComponent(preset)}`;

    fetch(`/api/metrics?${query}`)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Request failed");
        return body as MetricsPayload;
      })
      .then((payload) => {
        if (!active) return;
        setData(payload);
        if (preset !== "custom") {
          setStart(payload.range.start);
          setEnd(payload.range.end);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Failed to load metrics");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [preset, start, end]);

  const aov = data?.averageOrderValue;
  const totalRefundsInWindow =
    data?.returnsByProduct.reduce((sum, item) => sum + item.refundTotal, 0) ?? 0;

  return (
    <main className="mx-auto max-w-6xl px-6 py-10 space-y-8">
      <header className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between border-b border-[var(--border)] pb-6">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-[var(--muted)]">
            store-metrics · May–Oct 2025
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight">
            Merchant Order Metrics
          </h1>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Backed by 28 real clothing-store line items. Weeks start Monday
            (reference date: <span className="font-mono">2025-10-27</span>).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PRESET_LABELS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPreset(item.id)}
              className={`rounded-md border px-3 py-1.5 text-sm transition ${
                preset === item.id
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-[var(--border)] bg-white text-zinc-700 hover:border-zinc-400"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <section className="flex flex-wrap items-center gap-3 text-sm">
        <label className="flex items-center gap-2 text-[var(--muted)]">
          Start
          <input
            type="date"
            value={start}
            onChange={(e) => {
              setPreset("custom");
              setStart(e.target.value);
            }}
            className="rounded-md border border-[var(--border)] bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-900"
          />
        </label>
        <label className="flex items-center gap-2 text-[var(--muted)]">
          End
          <input
            type="date"
            value={end}
            onChange={(e) => {
              setPreset("custom");
              setEnd(e.target.value);
            }}
            className="rounded-md border border-[var(--border)] bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-900"
          />
        </label>
        <span className="ml-auto font-mono text-xs text-[var(--muted)]">
          GET /api/metrics?start={start}&amp;end={end}
        </span>
      </section>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading && !data ? (
        <p className="text-sm text-[var(--muted)]">Loading metrics…</p>
      ) : data && aov ? (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                Gross Sales
              </p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {money(aov.grossSales)}
              </p>
              <p className="mt-1 text-xs text-[var(--muted)] tabular-nums">
                {aov.totalUnits} units · {money(aov.discounts)} discounts
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                Orders
              </p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {aov.orderCount}
              </p>
              <p className="mt-1 text-xs text-[var(--muted)] tabular-nums">
                {aov.averageUnitsPerOrder.toFixed(2)} units / order
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                Average Order Value
              </p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">
                {money(aov.grossAov)}
              </p>
              <p className="mt-1 text-xs text-[var(--muted)] tabular-nums">
                Net AOV: {money(aov.netAov)}
              </p>
            </div>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-5">
              <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                Refunds (by return date)
              </p>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-[var(--negative)]">
                {money(totalRefundsInWindow)}
              </p>
              <p className="mt-1 text-xs text-[var(--muted)] tabular-nums">
                {data.returnsByProduct.reduce((s, r) => s + r.returnCount, 0)} returned line items
              </p>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="border-b border-[var(--border)] px-5 py-3.5">
                <h2 className="text-sm font-semibold">Returns by Product</h2>
                <p className="text-xs text-[var(--muted)] font-mono">
                  returnsByProduct(start, end)
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                    <tr>
                      <th className="px-5 py-2.5">Product</th>
                      <th className="px-5 py-2.5 text-right">Units</th>
                      <th className="px-5 py-2.5 text-right">Refunds</th>
                      <th className="px-5 py-2.5">Reasons</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.returnsByProduct.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-5 py-6 text-center text-xs text-[var(--muted)]"
                        >
                          No returns in this date range.
                        </td>
                      </tr>
                    ) : (
                      data.returnsByProduct.map((row) => (
                        <tr key={row.productId}>
                          <td className="px-5 py-3 font-medium">{row.productTitle}</td>
                          <td className="px-5 py-3 text-right tabular-nums">
                            {row.returnedUnits}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-[var(--negative)]">
                            {money(row.refundTotal)}
                          </td>
                          <td className="px-5 py-3 text-xs text-[var(--muted)]">
                            {Object.entries(row.reasons)
                              .map(([reason, count]) => `${reason} (${count})`)
                              .join(", ")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="border-b border-[var(--border)] px-5 py-3.5">
                <h2 className="text-sm font-semibold">Top Products by Revenue</h2>
                <p className="text-xs text-[var(--muted)] font-mono">
                  topProductsByRevenue(start, end)
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                    <tr>
                      <th className="px-5 py-2.5">Product</th>
                      <th className="px-5 py-2.5 text-right">Units</th>
                      <th className="px-5 py-2.5 text-right">Gross</th>
                      <th className="px-5 py-2.5 text-right">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.topProductsByRevenue.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-5 py-6 text-center text-xs text-[var(--muted)]"
                        >
                          No orders in this date range.
                        </td>
                      </tr>
                    ) : (
                      data.topProductsByRevenue.map((row) => (
                        <tr key={row.productId}>
                          <td className="px-5 py-3">
                            <div className="font-medium">{row.productTitle}</div>
                            <div className="text-xs text-[var(--muted)]">
                              {row.productCategory}
                            </div>
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums">
                            {row.unitsSold}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums">
                            {money(row.grossRevenue)}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums font-medium">
                            {money(row.netRevenue)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="border-b border-[var(--border)] px-5 py-3.5">
                <h2 className="text-sm font-semibold">Sales by Day</h2>
                <p className="text-xs text-[var(--muted)] font-mono">
                  salesByDay(start, end)
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                    <tr>
                      <th className="px-5 py-2.5">Date</th>
                      <th className="px-5 py-2.5 text-right">Gross</th>
                      <th className="px-5 py-2.5 text-right">Refunds</th>
                      <th className="px-5 py-2.5 text-right">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.salesByDay.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-5 py-6 text-center text-xs text-[var(--muted)]"
                        >
                          No sales or refund activity in this range.
                        </td>
                      </tr>
                    ) : (
                      data.salesByDay.map((row) => (
                        <tr key={row.date}>
                          <td className="px-5 py-3 font-mono text-xs">{row.date}</td>
                          <td className="px-5 py-3 text-right tabular-nums">
                            {money(row.grossSales)}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums text-[var(--negative)]">
                            {row.refunds > 0 ? money(row.refunds) : "—"}
                          </td>
                          <td className="px-5 py-3 text-right tabular-nums font-medium">
                            {money(row.netSales)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
              <div className="border-b border-[var(--border)] px-5 py-3.5">
                <h2 className="text-sm font-semibold">Orders by Day</h2>
                <p className="text-xs text-[var(--muted)] font-mono">
                  ordersByDay(start, end)
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-50 text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                    <tr>
                      <th className="px-5 py-2.5">Date</th>
                      <th className="px-5 py-2.5 text-right">Orders</th>
                      <th className="px-5 py-2.5">Channels</th>
                      <th className="px-5 py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {data.ordersByDay.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-5 py-6 text-center text-xs text-[var(--muted)]"
                        >
                          No orders in this date range.
                        </td>
                      </tr>
                    ) : (
                      data.ordersByDay.map((row) => (
                        <tr key={row.date}>
                          <td className="px-5 py-3 font-mono text-xs">{row.date}</td>
                          <td className="px-5 py-3 text-right tabular-nums font-medium">
                            {row.orderCount}
                          </td>
                          <td className="px-5 py-3 text-xs text-[var(--muted)]">
                            {Object.entries(row.byChannel)
                              .map(([channel, count]) => `${channel}: ${count}`)
                              .join(", ")}
                          </td>
                          <td className="px-5 py-3 text-xs text-[var(--muted)]">
                            {Object.entries(row.byFulfillmentStatus)
                              .filter(([, count]) => count > 0)
                              .map(([status, count]) => `${status} (${count})`)
                              .join(", ")}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
