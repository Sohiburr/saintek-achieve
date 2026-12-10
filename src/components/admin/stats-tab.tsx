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
import { useLanguage } from "@/components/providers/language-provider";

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
}

export function AdminStatsTab() {
  const { t } = useLanguage();
  const [data, setData] = React.useState<StatsResponse | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch("/api/stats", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => setData(json))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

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

  return (
    <div className="space-y-6">
      {/* Flat Monochrome KPI Cards (no giant icons) */}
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
          <CardHeader className="border-b border-zinc-100 pb-3">
            <CardTitle className="text-sm">
              {t("admin.stats.chartYearly")}
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={data.byYear}
                  margin={{ top: 8, right: 16, left: -12, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#F4F4F5" />
                  <XAxis
                    dataKey="year"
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
