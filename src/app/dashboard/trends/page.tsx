"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  TrendingUp, RefreshCw, Plus, Loader2, Flame, Sparkles,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { STORY_CATEGORIES } from "@/types";

interface Trend {
  id: string;
  keyword: string;
  source: string;
  score: number;
  viralityPrediction?: number;
  volume?: number;
  growthRate?: number;
  relatedKeywords?: string[];
  contentIdeas?: string[];
  category?: string;
}

export default function TrendsPage() {
  const queryClient = useQueryClient();

  const { data: trends, isLoading } = useQuery({
    queryKey: ["trends"],
    queryFn: async () => {
      const res = await fetch("/api/trends?limit=24");
      const json = await res.json();
      return (json.data ?? []) as Trend[];
    },
  });

  const refreshMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/trends", { method: "POST" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trends"] });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <TrendingUp className="h-8 w-8 text-brand-500" />
            Trend Discovery
          </h1>
          <p className="text-muted-foreground mt-1">
            AI-powered trending topics for your next viral story
          </p>
        </div>
        <Button
          variant="brand"
          className="gap-2"
          disabled={refreshMutation.isPending}
          onClick={() => refreshMutation.mutate()}
        >
          {refreshMutation.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Refresh Trends
        </Button>
      </div>

      {refreshMutation.isSuccess && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-lg border border-green-500/30 bg-green-500/10 px-4 py-3 text-sm text-green-400"
        >
          Trends refreshed successfully
        </motion.div>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-48 w-full rounded-xl" />
          ))}
        </div>
      ) : !trends?.length ? (
        <Card glass>
          <CardContent className="py-16 text-center">
            <Sparkles className="mx-auto h-12 w-12 text-muted-foreground/40" />
            <p className="mt-4 text-lg font-medium">No trends discovered yet</p>
            <Button
              variant="brand"
              className="mt-4 gap-2"
              onClick={() => refreshMutation.mutate()}
            >
              <RefreshCw className="h-4 w-4" />
              Discover Trends
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {trends.map((trend, i) => (
            <motion.div
              key={trend.id}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.04 }}
            >
              <Card glass className="group h-full hover:border-brand-500/30 transition-colors">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base line-clamp-2">{trend.keyword}</CardTitle>
                    <Badge variant="brand" className="shrink-0 gap-1">
                      <Flame className="h-3 w-3" />
                      {trend.score}
                    </Badge>
                  </div>
                  <Badge variant="secondary" className="w-fit text-xs">
                    {trend.source.replace(/_/g, " ")}
                  </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                  {trend.viralityPrediction != null && (
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="text-muted-foreground">Virality Prediction</span>
                        <span className="text-brand-400">{Math.round(trend.viralityPrediction)}%</span>
                      </div>
                      <Progress value={trend.viralityPrediction} />
                    </div>
                  )}

                  {trend.category && (
                    <p className="text-muted-foreground text-xs">
                      {STORY_CATEGORIES.find((c) => c.value === trend.category)?.icon}{" "}
                      Suggested: {trend.category.replace(/_/g, " ")}
                    </p>
                  )}

                  {trend.contentIdeas && trend.contentIdeas.length > 0 && (
                    <p className="text-muted-foreground text-xs line-clamp-2">
                      💡 {trend.contentIdeas[0]}
                    </p>
                  )}

                  {trend.relatedKeywords && trend.relatedKeywords.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {trend.relatedKeywords.slice(0, 3).map((kw) => (
                        <Badge key={kw} variant="outline" className="text-[10px]">{kw}</Badge>
                      ))}
                    </div>
                  )}

                  <Link href={`/dashboard/stories/new?trend=${encodeURIComponent(trend.keyword)}`}>
                    <Button variant="brand" size="sm" className="w-full gap-2">
                      <Plus className="h-3 w-3" />
                      Create Story
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
