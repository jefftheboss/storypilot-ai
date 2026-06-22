"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Plus, ChevronLeft, ChevronRight, Filter, Sparkles, Search,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { ScoreRing } from "@/components/dashboard/score-ring";
import { STORY_CATEGORIES } from "@/types";

const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "DRAFT", label: "Draft" },
  { value: "GENERATING", label: "Generating" },
  { value: "AI_REVIEW", label: "AI Review" },
  { value: "PENDING_REVIEW", label: "Pending Review" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "SCHEDULED", label: "Scheduled" },
  { value: "PUBLISHED", label: "Published" },
  { value: "FAILED", label: "Failed" },
];

function statusVariant(status: string) {
  if (status === "PUBLISHED") return "success";
  if (status === "PENDING_REVIEW" || status === "AI_REVIEW") return "warning";
  if (status === "REJECTED" || status === "FAILED") return "destructive";
  if (status === "APPROVED" || status === "SCHEDULED") return "brand";
  return "secondary";
}

export default function StoriesPage() {
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["stories", page, status, category],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: "12" });
      if (status) params.set("status", status);
      if (category) params.set("category", category);
      const res = await fetch(`/api/stories?${params}`);
      const json = await res.json();
      return json.data as {
        stories: Array<{
          id: string;
          title: string;
          hook: string;
          status: string;
          category: string;
          duration: string;
          viralityScore?: number | null;
          retentionScore?: number | null;
          createdAt: string;
          thumbnails?: Array<{ url: string }>;
        }>;
        total: number;
        totalPages: number;
        page: number;
      };
    },
  });

  const stories = data?.stories.filter((s) =>
    !search || s.title.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Stories</h1>
          <p className="text-muted-foreground mt-1">
            Manage your AI-generated content pipeline
          </p>
        </div>
        <Link href="/dashboard/stories/new">
          <Button variant="brand" className="gap-2">
            <Plus className="h-4 w-4" />
            Create Story
          </Button>
        </Link>
      </div>

      <Card glass>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Filter className="h-4 w-4 text-brand-500" />
              Filters
            </CardTitle>
            <div className="flex flex-wrap gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search stories..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-48 pl-9"
                />
              </div>
              <select
                value={status}
                onChange={(e) => { setStatus(e.target.value); setPage(1); }}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <select
                value={category}
                onChange={(e) => { setCategory(e.target.value); setPage(1); }}
                className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
              >
                <option value="">All Categories</option>
                {STORY_CATEGORIES.map((cat) => (
                  <option key={cat.value} value={cat.value}>
                    {cat.icon} {cat.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[...Array(6)].map((_, i) => (
                <Skeleton key={i} className="h-40 w-full rounded-xl" />
              ))}
            </div>
          ) : stories.length === 0 ? (
            <div className="py-16 text-center">
              <Sparkles className="mx-auto h-12 w-12 text-muted-foreground/40" />
              <p className="mt-4 text-lg font-medium">No stories found</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Adjust filters or create your first story
              </p>
              <Link href="/dashboard/stories/new">
                <Button variant="brand" className="mt-4 gap-2">
                  <Plus className="h-4 w-4" />
                  Create Story
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {stories.map((story, i) => (
                <motion.div
                  key={story.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <Link href={`/dashboard/review/${story.id}`}>
                    <Card glass className="group h-full hover:border-brand-500/30 transition-colors cursor-pointer">
                      <CardContent className="p-4">
                        <div className="flex gap-4">
                          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-muted/50">
                            {story.thumbnails?.[0]?.url ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={story.thumbnails[0].url}
                                alt=""
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-2xl">
                                {STORY_CATEGORIES.find((c) => c.value === story.category)?.icon ?? "📝"}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-semibold text-sm line-clamp-2 group-hover:text-brand-400 transition-colors">
                                {story.title}
                              </h3>
                              <Badge variant={statusVariant(story.status) as "success" | "warning" | "destructive" | "brand" | "secondary"}>
                                {story.status.replace(/_/g, " ")}
                              </Badge>
                            </div>
                            <p className="text-muted-foreground mt-1 text-xs line-clamp-1">
                              {story.category.replace(/_/g, " ")} · {story.duration.replace(/_/g, " ").toLowerCase()}
                            </p>
                          </div>
                        </div>
                        {story.viralityScore != null && (
                          <div className="mt-4 flex justify-center">
                            <ScoreRing score={story.viralityScore} label="Virality" size="sm" />
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}

          {data && data.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between border-t border-border/50 pt-4">
              <p className="text-muted-foreground text-sm">
                Page {data.page} of {data.totalPages} · {data.total} stories
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= data.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
