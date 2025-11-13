"use client";
import React, { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, RefreshCw, Activity, DollarSign, Timer, HelpCircle } from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

/**
 * Minimal, single-file React dashboard for your RAG telemetry.
 *
 * Assumes your FastAPI has these endpoints:
 *   GET  /metrics?window=24h|7d|30d
 *   GET  /metrics/series?window=24h|7d|30d        -> [{ day: "2025-10-31", avg_ms: 123 }]
 *   GET  /metrics/tenants?window=24h|7d|30d       -> [{ tenant_id, calls, avg_ms, usd_total, idk_count }]
 *
 * Props:
 *   baseUrl: string  // e.g. "http://localhost:8000" or your deployed FastAPI origin
 */
export default function RagMetricsDashboard({ baseUrl = "http://localhost:8000" }: { baseUrl?: string }) {
  const [windowSel, setWindowSel] = useState<"24h" | "7d" | "30d">("24h");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [kpis, setKpis] = useState<any | null>(null);
  const [series, setSeries] = useState<Array<{ day: string; avg_ms: number }>>([]);
  const [tenants, setTenants] = useState<Array<any>>([]);

  const qs = useMemo(() => new URLSearchParams({ window: windowSel }).toString(), [windowSel]);

  async function loadAll() {
    try {
      setLoading(true);
      setError(null);

      const [kpiRes, seriesRes, tenantsRes] = await Promise.all([
        fetch(`/api/metrics?${qs}`, { cache: "no-store" }),
        fetch(`/api/metrics/series?${qs}`, { cache: "no-store" }),
        fetch(`/api/metrics/tenants?${qs}`, { cache: "no-store" }),
      ]);


      if (!kpiRes.ok) throw new Error(`metrics ${kpiRes.status}`);
      if (!seriesRes.ok) throw new Error(`series ${seriesRes.status}`);
      if (!tenantsRes.ok) throw new Error(`tenants ${tenantsRes.status}`);

      const kpiJson = await kpiRes.json();
      const seriesJson = await seriesRes.json();
      const tenantsJson = await tenantsRes.json();

      setKpis(kpiJson);
      setSeries(seriesJson || []);
      setTenants(tenantsJson || []);
    } catch (e: any) {
      setError(e?.message || "Failed to load metrics");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qs, baseUrl]);

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-semibold">RAG Metrics Dashboard</h1>
            <p className="text-sm text-gray-500">Latency • Cost • "I don't know" rate • Per-tenant breakdown</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={windowSel}
              onChange={(e) => setWindowSel(e.target.value as any)}
              className="rounded-xl border px-3 py-2"
            >
              <option value="24h">Last 24h</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
            </select>
            <Button variant="outline" onClick={loadAll} disabled={loading} className="gap-2 rounded-xl">
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              Refresh
            </Button>
            <div className="hidden md:block">
              <Input defaultValue={baseUrl} readOnly className="rounded-xl" />
            </div>
          </div>
        </header>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <KpiCard
            title="Total Calls"
            value={fmtInt(kpis?.total_calls)}
            icon={<Activity className="h-5 w-5" />}
          />
          <KpiCard
            title="Avg Latency (ms)"
            value={fmtInt(kpis?.avg_ms)}
            icon={<Timer className="h-5 w-5" />}
          />
          <KpiCard
            title="P95 Latency (ms)"
            value={fmtInt(kpis?.p95_ms)}
            icon={<Timer className="h-5 w-5" />}
          />
          <KpiCard
            title="Cost | IDK%"
            value={`${fmtUsd(kpis?.usd_total)} | ${fmtPct(kpis?.idk_rate_pct)}`}
            icon={<DollarSign className="h-5 w-5" />}
          />
        </div>

        {/* Latency Trend */}
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium">Average Latency by Day</h2>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series} margin={{ left: 12, right: 12, top: 8, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="day" tickFormatter={(d) => shortDate(d)} />
                  <YAxis />
                  <Tooltip formatter={(v: any) => [`${v} ms`, "Avg ms"]} labelFormatter={(l) => longDate(l)} />
                  <Line type="monotone" dataKey="avg_ms" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Per-tenant table */}
        <Card className="rounded-2xl shadow-sm">
          <CardContent className="p-4 md:p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium">Per-tenant Summary</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-gray-500">
                    <th className="py-2 pr-4">Tenant</th>
                    <th className="py-2 pr-4">Calls</th>
                    <th className="py-2 pr-4">Avg ms</th>
                    <th className="py-2 pr-4">Cost (USD)</th>
                    <th className="py-2 pr-4">IDK</th>
                  </tr>
                </thead>
                <tbody>
                  {tenants.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-gray-500">
                        {loading ? "Loading..." : "No data for this window"}
                      </td>
                    </tr>
                  ) : (
                    tenants.map((t) => (
                      <tr key={t.tenant_id ?? ""} className="border-t border-gray-100">
                        <td className="py-2 pr-4">{t.tenant_id ?? "—"}</td>
                        <td className="py-2 pr-4">{fmtInt(t.calls)}</td>
                        <td className="py-2 pr-4">{fmtInt(t.avg_ms)}</td>
                        <td className="py-2 pr-4">{fmtUsd(t.usd_total)}</td>
                        <td className="py-2 pr-4">{fmtInt(t.idk_count)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        {error && (
          <div className="text-red-600 text-sm flex items-center gap-2">
            <HelpCircle className="h-4 w-4" />
            <span>{error}</span>
          </div>
        )}

        <footer className="text-xs text-gray-400 pt-4">
          Built with React, Tailwind, shadcn/ui & Recharts · Point this UI at your FastAPI base URL
        </footer>
      </div>
    </div>
  );
}

function KpiCard({ title, value, icon }: { title: string; value: string | number | undefined; icon?: React.ReactNode }) {
  return (
    <Card className="rounded-2xl shadow-sm">
      <CardContent className="p-4 md:p-6">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm text-gray-500">{title}</div>
            <div className="text-2xl font-semibold mt-1">{value ?? "—"}</div>
          </div>
          <div className="opacity-60">{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- utils ----------
function fmtInt(n: any) {
  if (n === null || n === undefined) return "—";
  const v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString() : "—";
}
function fmtUsd(n: any) {
  if (n === null || n === undefined) return "$0.00";
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString(undefined, { style: "currency", currency: "USD" });
}
function fmtPct(n: any) {
  if (n === null || n === undefined) return "0%";
  const v = Number(n);
  if (!Number.isFinite(v)) return "—";
  return `${v.toFixed(2)}%`;
}
function shortDate(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}
function longDate(iso: string) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
  } catch {
    return iso;
  }
}
