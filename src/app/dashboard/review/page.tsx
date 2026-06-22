"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Bell, ArrowRight, Clock, Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScoreRing } from "@/components/dashboard/score-ring";
import { StatsCard } from "@/components/dashboard/stats-card";
import { STORY_CATEGORIES } from "@/types";

export default function ReviewPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["review-stories"],
    queryFn: async () => {
      const res = await fetch("/api/stories?status=PENDING_REVIEW&limit=50");
      const json = await res.json();
      return json.data?.stories ?? [];
    },
  });

  const stories = data ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Review Queue</h1>
          <p className="text-muted-foreground mt-1">
            Approve or refine AI-generated stories before publishing
          </p>
        </div>
        <Badge variant="warning" className="gap-1 px-3 py-1">
          <Bell className="h-3 w-3" />
          {stories.length} pending
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <StatsCard
          title="Pending Review"
          value={stories.length}
          icon={Bell}
          loading={isLoading}
          change={stories.length > 0 ? "Needs your attention" : "All caught up"}
          changeType={stories.length > 0 ? "negative" : "positive"}
        />
        <StatsCard
          title="Avg Virality"
          value={stories.length > 0
            ? Math.round(stories.reduce((s: number, st: { viralityScore?: number }) => s + (st.viralityScore ?? 0), 0) / stories.length)
            : 0}
          icon={Sparkles}
          loading={isLoading}
        />
        <StatsCard
          title="High Priority"
          value={stories.filter((s: { viralityScore?: number }) => (s.viralityScore ?? 0) >= 80).length}
          icon={ArrowRight}
          loading={isLoading}
          change="Score ≥ 80"
          changeType="neutral"
        />
      </div>

      <Card glass>
        <CardHeader>
          <CardTitle>Stories Awaiting Review</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(4)].map((_, i) => (
                <Skeleton key={i} className="h-24 w-full rounded-xl" />
              ))}
            </div>
          ) : stories.length === 0 ? (
            <div className="py-16 text-center">
              <Sparkles className="mx-auto h-12 w-12 text-green-500/40" />
              <p className="mt-4 text-lg font-medium">Review queue is empty</p>
              <p className="text-muted-foreground mt-1 text-sm">
                New stories will appear here when AI generation completes
              </p>
              <Link href="/dashboard/stories/new">
                <Button variant="brand" className="mt-4">Create Story</Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {stories.map((story: {
                id: string;
                title: string;
                hook: string;
                category: string;
                duration: string;
                viralityScore?: number | null;
                retentionScore?: number | null;
                emotionalScore?: number | null;
                engagementScore?: number | null;
                createdAt: string;
              }, i: number) => (
                <motion.div
                  key={story.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Link href={`/dashboard/review/${story.id}`}>
                    <div className="group flex flex-col gap-4 rounded-xl border border-border/50 p-4 transition-all hover:border-brand-500/30 sm:flex-row sm:items-center">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-brand-600/10 text-xl">
                        {STORY_CATEGORIES.find((c) => c.value === story.category)?.icon ?? "📝"}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-semibold group-hover:text-brand-400 transition-colors">
                          {story.title}
                        </h3>
                        <p className="text-muted-foreground mt-0.5 text-sm line-clamp-1">
                          {story.hook}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">
                            {story.category.replace(/_/g, " ")}
                          </Badge>
                          <span className="text-muted-foreground flex items-center gap-1 text-xs">
                            <Clock className="h-3 w-3" />
                            {story.duration.replace(/_/g, " ").toLowerCase()}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        {story.viralityScore != null && (
                          <ScoreRing score={story.viralityScore} label="Virality" size="sm" />
                        )}
                        <Button variant="brand" size="sm" className="gap-1">
                          Review
                          <ArrowRight className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
