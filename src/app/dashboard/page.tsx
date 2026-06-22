"use client";

import { useQuery } from "@tanstack/react-query";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import {
  FileText, Eye, Users, TrendingUp, Plus, ArrowRight, Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";

export default function DashboardPage() {
  const { data: stats, isLoading } = useQuery({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const res = await fetch("/api/analytics?type=dashboard");
      const json = await res.json();
      return json.data;
    },
  });

  const { data: recentStories } = useQuery({
    queryKey: ["recent-stories"],
    queryFn: async () => {
      const res = await fetch("/api/stories?limit=5");
      const json = await res.json();
      return json.data?.stories || [];
    },
  });

  const { data: trends } = useQuery({
    queryKey: ["top-trends"],
    queryFn: async () => {
      const res = await fetch("/api/trends?limit=5");
      const json = await res.json();
      return json.data || [];
    },
  });

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">
            Overview of your content pipeline
          </p>
        </div>
        <Link href="/dashboard/stories/new">
          <Button variant="brand" className="gap-2">
            <Plus className="h-4 w-4" />
            New Story
          </Button>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatsCard
          title="Total Stories"
          value={stats?.totalStories ?? 0}
          icon={FileText}
          loading={isLoading}
        />
        <StatsCard
          title="Pending Review"
          value={stats?.pendingReview ?? 0}
          change={stats?.pendingReview > 0 ? "Needs attention" : "All caught up"}
          changeType={stats?.pendingReview > 0 ? "negative" : "positive"}
          icon={Sparkles}
          loading={isLoading}
        />
        <StatsCard
          title="Total Views"
          value={stats?.totalViews ?? 0}
          icon={Eye}
          loading={isLoading}
        />
        <StatsCard
          title="Avg Virality Score"
          value={Math.round(stats?.avgViralityScore ?? 0)}
          icon={TrendingUp}
          loading={isLoading}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card glass>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Stories</CardTitle>
            <Link href="/dashboard/stories">
              <Button variant="ghost" size="sm" className="gap-1">
                View all <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {!recentStories ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : recentStories.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Sparkles className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No stories yet. Create your first one!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentStories.map((story: {
                  id: string; title: string; status: string;
                  viralityScore?: number; category: string;
                }) => (
                  <Link
                    key={story.id}
                    href={`/dashboard/review/${story.id}`}
                    className="flex items-center justify-between rounded-lg border border-border/50 p-3 hover:border-brand-500/30 transition-colors"
                  >
                    <div>
                      <p className="font-medium text-sm">{story.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">
                        {story.category.replace(/_/g, " ")}
                      </p>
                    </div>
                    <Badge variant={
                      story.status === "PUBLISHED" ? "success" :
                      story.status === "PENDING_REVIEW" ? "warning" : "secondary"
                    }>
                      {story.status.replace(/_/g, " ")}
                    </Badge>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card glass>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Trending Now</CardTitle>
            <Link href="/dashboard/trends">
              <Button variant="ghost" size="sm" className="gap-1">
                Explore <ArrowRight className="h-3 w-3" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {!trends ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-3">
                {trends.slice(0, 5).map((trend: {
                  id: string; keyword: string; score: number; source: string;
                }) => (
                  <motion.div
                    key={trend.id}
                    className="flex items-center justify-between rounded-lg border border-border/50 p-3"
                    whileHover={{ borderColor: "rgba(99,102,241,0.3)" }}
                  >
                    <div>
                      <p className="font-medium text-sm">{trend.keyword}</p>
                      <p className="text-xs text-muted-foreground">{trend.source}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="brand">{trend.score}</Badge>
                      <Link href={`/dashboard/stories/new?trend=${encodeURIComponent(trend.keyword)}`}>
                        <Button variant="ghost" size="sm">
                          <Plus className="h-3 w-3" />
                        </Button>
                      </Link>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
