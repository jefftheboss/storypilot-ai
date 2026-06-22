"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend,
} from "recharts";
import { motion } from "framer-motion";
import {
  BarChart3, Eye, Users, TrendingUp, DollarSign,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatsCard } from "@/components/dashboard/stats-card";
import { useAppStore } from "@/stores/app-store";
import { formatNumber } from "@/lib/utils";

const PERIODS = [
  { value: "daily", label: "7 Days" },
  { value: "weekly", label: "30 Days" },
  { value: "monthly", label: "90 Days" },
  { value: "yearly", label: "1 Year" },
] as const;

type Period = typeof PERIODS[number]["value"];

export default function AnalyticsPage() {
  const { activeChannelId, setActiveChannel } = useAppStore();
  const [period, setPeriod] = useState<Period>("weekly");

  const { data: channels } = useQuery({
    queryKey: ["channels"],
    queryFn: async () => {
      const res = await fetch("/api/analytics?type=channels");
      const json = await res.json();
      return json.data ?? [];
    },
  });

  const channelId = activeChannelId ?? channels?.[0]?.id;

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const res = await fetch("/api/analytics?type=dashboard");
      const json = await res.json();
      return json.data;
    },
  });

  const { data: chartData, isLoading: chartLoading } = useQuery({
    queryKey: ["analytics-chart", channelId, period],
    queryFn: async () => {
      const res = await fetch(`/api/analytics?type=chart&channelId=${channelId}&period=${period}`);
      const json = await res.json();
      return json.data ?? [];
    },
    enabled: !!channelId,
  });

  const chartTooltipStyle = {
    backgroundColor: "hsl(240 10% 6%)",
    border: "1px solid hsl(240 3.7% 15.9%)",
    borderRadius: "8px",
    fontSize: "12px",
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <BarChart3 className="h-8 w-8 text-brand-500" />
            Analytics
          </h1>
          <p className="text-muted-foreground mt-1">
            Track performance across your channels
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <select
            value={channelId ?? ""}
            onChange={(e) => setActiveChannel(e.target.value || null)}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          >
            {!channels?.length && <option value="">No channels</option>}
            {channels?.map((ch: { id: string; name: string; platform: string }) => (
              <option key={ch.id} value={ch.id}>
                {ch.name} ({ch.platform})
              </option>
            ))}
          </select>
          <div className="flex rounded-lg border border-border/50 overflow-hidden">
            {PERIODS.map((p) => (
              <button
                key={p.value}
                onClick={() => setPeriod(p.value)}
                className={`px-3 py-2 text-xs font-medium transition-colors ${
                  period === p.value
                    ? "bg-brand-600/20 text-brand-400"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatsCard title="Total Views" value={stats?.totalViews ?? 0} icon={Eye} loading={statsLoading} />
        <StatsCard title="Subscribers" value={stats?.totalSubscribers ?? 0} icon={Users} loading={statsLoading} />
        <StatsCard
          title="Engagement Rate"
          value={`${((stats?.engagementRate ?? 0) * 100).toFixed(1)}%`}
          icon={TrendingUp}
          loading={statsLoading}
        />
        <StatsCard
          title="Avg Virality"
          value={Math.round(stats?.avgViralityScore ?? 0)}
          icon={BarChart3}
          loading={statsLoading}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
          <Card glass>
            <CardHeader>
              <CardTitle className="text-base">Views Over Time</CardTitle>
            </CardHeader>
            <CardContent>
              {chartLoading ? (
                <Skeleton className="h-64 w-full" />
              ) : !chartData?.length ? (
                <div className="flex h-64 items-center justify-center text-muted-foreground text-sm">
                  No data for selected period
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={chartData}>
                    <defs>
                      <linearGradient id="viewsGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 3.7% 15.9%)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(240 5% 64.9%)" />
                    <YAxis tick={{ fontSize: 11 }} stroke="hsl(240 5% 64.9%)" tickFormatter={formatNumber} />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Area
                      type="monotone"
                      dataKey="views"
                      stroke="#6366f1"
                      fill="url(#viewsGrad)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card glass>
            <CardHeader>
              <CardTitle className="text-base">Engagement & Subscribers</CardTitle>
            </CardHeader>
            <CardContent>
              {chartLoading ? (
                <Skeleton className="h-64 w-full" />
              ) : !chartData?.length ? (
                <div className="flex h-64 items-center justify-center text-muted-foreground text-sm">
                  No data for selected period
                </div>
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 3.7% 15.9%)" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(240 5% 64.9%)" />
                    <YAxis tick={{ fontSize: 11 }} stroke="hsl(240 5% 64.9%)" />
                    <Tooltip contentStyle={chartTooltipStyle} />
                    <Legend />
                    <Line type="monotone" dataKey="subscribers" stroke="#22c55e" strokeWidth={2} dot={false} />
                    <Line type="monotone" dataKey="engagement" stroke="#f59e0b" strokeWidth={2} dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <Card glass>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <DollarSign className="h-4 w-4" /> Revenue Trend
          </CardTitle>
        </CardHeader>
        <CardContent>
          {chartLoading ? (
            <Skeleton className="h-48 w-full" />
          ) : !chartData?.length ? (
            <div className="flex h-48 items-center justify-center text-muted-foreground text-sm">
              No revenue data
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 3.7% 15.9%)" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="hsl(240 5% 64.9%)" />
                <YAxis tick={{ fontSize: 11 }} stroke="hsl(240 5% 64.9%)" />
                <Tooltip contentStyle={chartTooltipStyle} />
                <Area type="monotone" dataKey="revenue" stroke="#22c55e" fill="url(#revGrad)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
