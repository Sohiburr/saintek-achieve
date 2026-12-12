"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/input";
import { useLanguage } from "@/components/providers/language-provider";
import { cn } from "@/lib/utils";

interface StatsResponse {
  summary: {
    totalStudents: number;
    totalAchievements: number;
    verifiedAchievements: number;
    pendingAchievements: number;
    rejectedAchievements: number;
  };
  byCategory: Array<{ category: string; count: number }>;
  byYear: Array<{ year: string; total: number; verified: number }>;
  byMonth: Array<{ month: number; total: number; verified: number }>;
  selectedYear: number;
  availableYears: number[];
}

export function AdminStatsTab() {
  const { t } = useLanguage();
  const [data, setData] = React.useState<StatsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [trendMode, setTrendMode] = React.useState<"yearly" | "monthly">(
    "yearly"
  );
  const [selectedYear, setSelectedYear] = React.useState<number | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const url = selectedYear
      ? `/api/stats?year=${selectedYear}`
      : "/api/stats";

    fetch(url, { cache: "no-store" })
      .then((r) => r.json())
      .then((json: StatsResponse) => {
        if (cancelled) return;
        setData(json);
        if (selectedYear === null && typeof json.selectedYear === "number") {
          setSelectedYear(json.selectedYear);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedYear]);

  if (loading || !data) {
    return (
      <p className="py-10 text-center text-sm text-[#71717A]">
        {t("common.loading")}
      </p>
    );
  }

  const kpis: Array<{ label: string; value: number; dot?: string }> = [
    { label: t("admin.stats.totalStudents"), value: data.summary.totalStudents },
    {
      label: t("admin.stats.totalAchievements"),
      value: data.summary.totalAchievements,
    },
    {
      label: t("admin.stats.verified"),
      value: data.summary.verifiedAchievements,
      dot: "bg-emerald-500",
    },
    {
      label: t("admin.stats.pending"),
      value: data.summary.pendingAchievements,
      dot: "bg-amber-500",
    },
    {
      label: t("admin.stats.rejected"),
      value: data.summary.rejectedAchievements,
      dot: "bg-rose-500",
    },
  ];

  const categoryChartData = data.byCategory.map((item) => ({
    name: t(`categories.${item.category}`),
    count: item.count,
  }));

  const activeYear = selectedYear ?? data.selectedYear;
  const monthlyChartData = (data.byMonth ?? []).map((item) => ({
    label: t(`admin.stats.months.m${item.month}`),
    total: item.total,
    verified: item.verified,
  }));

  const yearlyChartData = (data.byYear ?? []).map((item) => ({
    label: item.year,
    total: item.total,
    verified: item.verified,
  }));

  const trendChartData =
    trendMode === "monthly" ? monthlyChartData : yearlyChartData;

  return (
    <div className="space-y-6">
      {/* Flat Monochrome KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-lg border border-zinc-200 bg-white p-4"
          >
            <div className="flex items-center gap-1.5">
              {kpi.dot && (
                <span className={`h-1.5 w-1.5 rounded-full ${kpi.dot}`} />
              )}
              <span className="text-xs font-medium text-[#71717A]">
                {kpi.label}
              </span>
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-[#09090B]">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* 2 Responsive Recharts Visualizations */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="min-w-0">
          <CardHeader className="border-b border-zinc-100 pb-3">
            <CardTitle className="text-sm">
              {t("admin.stats.chartCategory")}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart
                  data={categoryChartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F4F4F5" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={{ stroke: "#E4E4E7" }}
                    tickLine={false}
                    angle={-16}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={{ stroke: "#E4E4E7" }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "6px",
                      border: "1px solid #E4E4E7",
                      boxShadow: "none",
                      fontSize: "12px",
                    }}
                  />
                  <Bar
                    dataKey="count"
                    name={t("admin.stats.verified")}
                    fill="#18181B"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader className="flex flex-col gap-2.5 border-b border-zinc-100 pb-3 sm:flex-row sm:items-center sm:justify-between">
            <CardTitle className="text-sm">
              {trendMode === "monthly"
                ? t("admin.stats.chartMonthly", { year: activeYear })
                : t("admin.stats.chartYearly")}
            </CardTitle>

            <div className="flex flex-wrap items-center gap-2">
              {trendMode === "monthly" && (
                <Select
                  value={String(activeYear)}
                  onChange={(e) => setSelectedYear(Number(e.target.value))}
                  aria-label={t("admin.stats.selectYear")}
                  className="h-7 w-24 px-2 py-0.5 font-mono text-xs"
                >
                  {(data.availableYears ?? [activeYear]).map((yr) => (
                    <option key={yr} value={String(yr)}>
                      {yr}
                    </option>
                  ))}
                </Select>
              )}

              <div
                className="inline-flex items-center rounded-md border border-zinc-200 bg-[#FAFAFA] p-0.5 text-[11px] font-medium"
                role="group"
                aria-label={t("admin.stats.chartYearly")}
              >
                <button
                  type="button"
                  onClick={() => setTrendMode("yearly")}
                  className={cn(
                    "rounded px-2.5 py-1 transition-colors cursor-pointer",
                    trendMode === "yearly"
                      ? "bg-[#18181B] text-white"
                      : "text-[#71717A] hover:text-[#09090B]"
                  )}
                >
                  {t("admin.stats.modeYearly")}
                </button>
                <button
                  type="button"
                  onClick={() => setTrendMode("monthly")}
                  className={cn(
                    "rounded px-2.5 py-1 transition-colors cursor-pointer",
                    trendMode === "monthly"
                      ? "bg-[#18181B] text-white"
                      : "text-[#71717A] hover:text-[#09090B]"
                  )}
                >
                  {t("admin.stats.modeMonthly")}
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={trendChartData}
                  margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F4F4F5" />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={{ stroke: "#E4E4E7" }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: "#71717A" }}
                    axisLine={{ stroke: "#E4E4E7" }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "6px",
                      border: "1px solid #E4E4E7",
                      boxShadow: "none",
                      fontSize: "12px",
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Area
                    type="monotone"
                    dataKey="total"
                    name={t("admin.stats.seriesTotal")}
                    stroke="#18181B"
                    fill="#18181B"
                    fillOpacity={0.07}
                    strokeWidth={1.75}
                  />
                  <Area
                    type="monotone"
                    dataKey="verified"
                    name={t("admin.stats.seriesVerified")}
                    stroke="#10B981"
                    fill="#10B981"
                    fillOpacity={0.1}
                    strokeWidth={1.75}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
