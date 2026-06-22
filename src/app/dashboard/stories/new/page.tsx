"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft, Sparkles, Loader2, Wand2, TrendingUp,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { STORY_CATEGORIES, STORY_DURATIONS, VOICE_TYPES } from "@/types";
import { cn } from "@/lib/utils";

function NewStoryForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const trendFromUrl = searchParams.get("trend") ?? "";

  const [category, setCategory] = useState(STORY_CATEGORIES[3].value);
  const [duration, setDuration] = useState(STORY_DURATIONS[1].value);
  const [voiceType, setVoiceType] = useState(VOICE_TYPES[3].value);
  const [trendKeyword, setTrendKeyword] = useState(trendFromUrl);
  const [autoGenerateMedia, setAutoGenerateMedia] = useState(true);

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          duration,
          trendKeyword: trendKeyword || undefined,
          autoGenerateMedia,
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || "Failed to create story");
      return json.data;
    },
    onSuccess: () => {
      localStorage.setItem("storypilot-default-voice", voiceType);
      router.push("/dashboard/stories");
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Link href="/dashboard/stories">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Create Story</h1>
          <p className="text-muted-foreground mt-1">
            Configure AI parameters for your next viral short
          </p>
        </div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <Card glass>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wand2 className="h-5 w-5 text-brand-500" />
              Story Configuration
            </CardTitle>
            <CardDescription>
              Select category, duration, and optional trend keyword to guide AI generation
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-8">
            <div>
              <label className="text-sm font-medium mb-3 block">Category</label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                {STORY_CATEGORIES.map((cat) => (
                  <button
                    key={cat.value}
                    type="button"
                    onClick={() => setCategory(cat.value)}
                    className={cn(
                      "rounded-lg border p-3 text-left text-sm transition-all hover:border-brand-500/50",
                      category === cat.value
                        ? "border-brand-500 bg-brand-600/10 text-brand-400"
                        : "border-border/50"
                    )}
                  >
                    <span className="text-lg">{cat.icon}</span>
                    <p className="mt-1 font-medium">{cat.label}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-3 block">Duration</label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {STORY_DURATIONS.map((dur) => (
                  <button
                    key={dur.value}
                    type="button"
                    onClick={() => setDuration(dur.value)}
                    className={cn(
                      "rounded-lg border px-4 py-3 text-sm font-medium transition-all",
                      duration === dur.value
                        ? "border-brand-500 bg-brand-600/10 text-brand-400"
                        : "border-border/50 hover:border-brand-500/30"
                    )}
                  >
                    {dur.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-3 block">Voice Type</label>
              <div className="flex flex-wrap gap-2">
                {VOICE_TYPES.map((voice) => (
                  <button
                    key={voice.value}
                    type="button"
                    onClick={() => setVoiceType(voice.value)}
                    className={cn(
                      "rounded-full border px-4 py-2 text-sm transition-all",
                      voiceType === voice.value
                        ? "border-brand-500 bg-brand-600/10 text-brand-400"
                        : "border-border/50 hover:border-brand-500/30"
                    )}
                  >
                    {voice.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-brand-500" />
                Trend Keyword
                <Badge variant="secondary" className="text-xs">Optional</Badge>
              </label>
              <Input
                placeholder="e.g. mysterious disappearance, startup failure..."
                value={trendKeyword}
                onChange={(e) => setTrendKeyword(e.target.value)}
              />
              <p className="text-muted-foreground mt-1.5 text-xs">
                Tie your story to a trending topic for higher virality potential
              </p>
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoGenerateMedia}
                onChange={(e) => setAutoGenerateMedia(e.target.checked)}
                className="h-4 w-4 rounded border-border accent-brand-600"
              />
              <div>
                <p className="text-sm font-medium">Auto-generate media after script</p>
                <p className="text-muted-foreground text-xs">
                  Automatically queue voice, thumbnail, and video generation
                </p>
              </div>
            </label>

            {createMutation.isError && (
              <p className="text-destructive text-sm">
                {(createMutation.error as Error).message}
              </p>
            )}

            <div className="flex gap-3 pt-2">
              <Button
                variant="brand"
                size="lg"
                className="flex-1 gap-2"
                disabled={createMutation.isPending}
                onClick={() => createMutation.mutate()}
              >
                {createMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Story
                  </>
                )}
              </Button>
              <Link href="/dashboard/stories">
                <Button variant="outline" size="lg">Cancel</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </motion.div>
    </div>
  );
}

export default function NewStoryPage() {
  return (
    <Suspense fallback={<div className="animate-pulse h-96 rounded-xl bg-muted/30" />}>
      <NewStoryForm />
    </Suspense>
  );
}
