"use client";

import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  DollarSign, Users, Clock, Target, CheckCircle2, Circle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { StatsCard } from "@/components/dashboard/stats-card";
import { useAppStore } from "@/stores/app-store";
import { formatNumber } from "@/lib/utils";
import type { MonetizationData } from "@/types";

export default function MonetizationPage() {
  const { activeChannelId, setActiveChannel } = useAppStore();

  const { data: channels } = useQuery({
    queryKey: ["channels"],
    queryFn: async () => {
      const res = await fetch("/api/analytics?type=channels");
      const json = await res.json();
      return json.data ?? [];
    },
  });

  const channelId = activeChannelId ?? channels?.[0]?.id;

  const { data: monetization, isLoading } = useQuery({
    queryKey: ["monetization", channelId],
    queryFn: async () => {
      const res = await fetch(`/api/analytics?type=monetization&channelId=${channelId}`);
      const json = await res.json();
      return json.data as MonetizationData | null;
    },
    enabled: !!channelId,
  });

  const progressItems = monetization ? [
    {
      label: "Subscribers",
      current: monetization.subscriberCount,
      target: monetization.subscriberTarget,
      icon: Users,
    },
    {
      label: "Watch Hours",
      current: monetization.watchHours,
      target: monetization.watchHoursTarget,
      icon: Clock,
    },
    {
      label: "Followers",
      current: monetization.followerCount,
      target: monetization.followerTarget,
      icon: Target,
    },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <DollarSign className="h-8 w-8 text-brand-500" />
            Monetization
          </h1>
          <p className="text-muted-foreground mt-1">
            Track progress toward platform monetization requirements
          </p>
        </div>
        {channels && channels.length > 1 && (
          <select
            value={channelId ?? ""}
            onChange={(e) => setActiveChannel(e.target.value || null)}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          >
            {channels.map((ch: { id: string; name: string; platform: string }) => (
              <option key={ch.id} value={ch.id}>
                {ch.name} ({ch.platform})
              </option>
            ))}
          </select>
        )}
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
      ) : !monetization ? (
        <Card glass>
          <CardContent className="py-16 text-center">
            <DollarSign className="mx-auto h-12 w-12 text-muted-foreground/40" />
            <p className="mt-4 text-muted-foreground">Connect a channel to track monetization</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex items-center gap-3">
            <Badge variant={monetization.isMonetized ? "success" : "warning"} className="px-3 py-1">
              {monetization.isMonetized ? "Monetized" : "Not Yet Monetized"}
            </Badge>
            <Badge variant="secondary">{monetization.platform}</Badge>
            {monetization.forecastDate && (
              <span className="text-muted-foreground text-sm">
                Forecast: {new Date(monetization.forecastDate).toLocaleDateString()}
              </span>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {progressItems.map((item, i) => {
              const pct = Math.min(100, (item.current / item.target) * 100);
              return (
                <motion.div
                  key={item.label}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.08 }}
                >
                  <StatsCard
                    title={item.label}
                    value={formatNumber(item.current)}
                    change={`${pct.toFixed(0)}% of ${formatNumber(item.target)}`}
                    changeType={pct >= 100 ? "positive" : "neutral"}
                    icon={item.icon}
                  />
                </motion.div>
              );
            })}
          </div>

          <Card glass>
            <CardHeader>
              <CardTitle>Progress to Monetization</CardTitle>
              <CardDescription>
                Platform requirements for {monetization.platform}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {progressItems.map((item) => {
                const pct = Math.min(100, (item.current / item.target) * 100);
                return (
                  <div key={item.label}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <item.icon className="h-4 w-4 text-brand-500" />
                        <span className="text-sm font-medium">{item.label}</span>
                      </div>
                      <span className="text-sm text-muted-foreground">
                        {formatNumber(item.current)} / {formatNumber(item.target)}
                      </span>
                    </div>
                    <Progress value={pct} className="h-3" />
                  </div>
                );
              })}
            </CardContent>
          </Card>

          <Card glass>
            <CardHeader>
              <CardTitle>Milestones</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {monetization.milestones.map((milestone, i) => (
                  <motion.div
                    key={milestone.name}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.05 }}
                    className={`flex items-center gap-4 rounded-lg border p-4 ${
                      milestone.completed
                        ? "border-green-500/30 bg-green-500/5"
                        : "border-border/50"
                    }`}
                  >
                    {milestone.completed ? (
                      <CheckCircle2 className="h-5 w-5 text-green-500 shrink-0" />
                    ) : (
                      <Circle className="h-5 w-5 text-muted-foreground shrink-0" />
                    )}
                    <div className="flex-1">
                      <p className="font-medium text-sm">{milestone.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {formatNumber(milestone.current)} / {formatNumber(milestone.target)}
                      </p>
                      <Progress
                        value={Math.min(100, (milestone.current / milestone.target) * 100)}
                        className="mt-2 h-1.5"
                      />
                    </div>
                    {milestone.completed && (
                      <Badge variant="success">Complete</Badge>
                    )}
                  </motion.div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
