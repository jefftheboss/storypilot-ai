"use client";

import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Film, Loader2, Play, Mic, FileText, Image as ImageIcon,
  Subtitles, RefreshCw, ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useStudioStore } from "@/stores/app-store";
import { cn } from "@/lib/utils";

const TABS = [
  { id: "script" as const, label: "Script", icon: FileText },
  { id: "audio" as const, label: "Audio", icon: Mic },
  { id: "video" as const, label: "Video", icon: Play },
  { id: "thumbnail" as const, label: "Thumbnail", icon: ImageIcon },
  { id: "captions" as const, label: "Captions", icon: Subtitles },
];

interface StudioStory {
  id: string;
  title: string;
  script: string;
  hook: string;
  status: string;
  videos?: Array<{
    id: string;
    url: string;
    renderStatus: string;
    renderProgress: number;
    audioTrack?: string | null;
    scenes?: Array<{ id: string; imageUrl: string; startTime: number; endTime: number; caption?: string }> | null;
  }>;
  thumbnails?: Array<{ id: string; url: string; isSelected: boolean }>;
  captions?: Array<{ id: string; text: string; startTime: number; endTime: number }>;
  assets?: Array<{ id: string; type: string; url: string }>;
}

export default function StudioPage() {
  const queryClient = useQueryClient();
  const {
    selectedStoryId,
    renderProgress,
    activeTab,
    setSelectedStory,
    setRenderProgress,
    setActiveTab,
  } = useStudioStore();

  const { data: stories, isLoading } = useQuery({
    queryKey: ["studio-stories"],
    queryFn: async () => {
      const res = await fetch("/api/stories?limit=20");
      const json = await res.json();
      return (json.data?.stories ?? []) as StudioStory[];
    },
  });

  const { data: storyDetail, isLoading: detailLoading } = useQuery({
    queryKey: ["studio-story", selectedStoryId],
    queryFn: async () => {
      const res = await fetch(`/api/stories/${selectedStoryId}`);
      const json = await res.json();
      return json.data as StudioStory;
    },
    enabled: !!selectedStoryId,
    refetchInterval: (query) => {
      const video = query.state.data?.videos?.[0];
      if (video && ["PENDING", "QUEUED", "PROCESSING"].includes(video.renderStatus)) {
        return 3000;
      }
      return false;
    },
  });

  useEffect(() => {
    if (stories?.length && !selectedStoryId) {
      setSelectedStory(stories[0].id);
    }
  }, [stories, selectedStoryId, setSelectedStory]);

  useEffect(() => {
    const progress = storyDetail?.videos?.[0]?.renderProgress ?? 0;
    setRenderProgress(progress);
  }, [storyDetail, setRenderProgress]);

  const generateMutation = useMutation({
    mutationFn: async (storyId: string) => {
      const res = await fetch(`/api/stories/${storyId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "generate_media" }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["studio-story", selectedStoryId] });
    },
  });

  const story = storyDetail;
  const video = story?.videos?.[0];
  const scenes = (video?.scenes as Array<{
    id: string;
    imageUrl: string;
    startTime: number;
    endTime: number;
    caption?: string;
  }> | null) ?? [];
  const audioAsset = story?.assets?.find((a) => a.type === "AUDIO");

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Film className="h-8 w-8 text-brand-500" />
            AI Video Studio
          </h1>
          <p className="text-muted-foreground mt-1">
            Render, preview, and refine your video assets
          </p>
        </div>
        {selectedStoryId && (
          <Button
            variant="brand"
            className="gap-2"
            disabled={generateMutation.isPending}
            onClick={() => generateMutation.mutate(selectedStoryId)}
          >
            {generateMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            Start Render
          </Button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-4">
        <Card glass className="lg:col-span-1">
          <CardHeader>
            <CardTitle className="text-base">Projects</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 max-h-96 overflow-y-auto">
            {isLoading ? (
              [...Array(4)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)
            ) : (
              stories?.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSelectedStory(s.id)}
                  className={cn(
                    "w-full rounded-lg border p-3 text-left text-sm transition-all",
                    selectedStoryId === s.id
                      ? "border-brand-500 bg-brand-600/10"
                      : "border-border/50 hover:border-brand-500/30"
                  )}
                >
                  <p className="font-medium line-clamp-1">{s.title}</p>
                  <Badge variant="secondary" className="mt-1 text-xs">
                    {s.status.replace(/_/g, " ")}
                  </Badge>
                </button>
              ))
            )}
          </CardContent>
        </Card>

        <div className="space-y-6 lg:col-span-3">
          {detailLoading && !story ? (
            <Skeleton className="h-96 w-full rounded-xl" />
          ) : story ? (
            <>
              <Card glass>
                <CardContent className="pt-6">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium">Render Progress</span>
                    <span className="text-sm text-brand-400">{renderProgress}%</span>
                  </div>
                  <Progress value={renderProgress} className="h-3" />
                  <div className="mt-2 flex items-center gap-2">
                    <Badge variant={
                      video?.renderStatus === "COMPLETED" ? "success" :
                      video?.renderStatus === "FAILED" ? "destructive" : "warning"
                    }>
                      {video?.renderStatus ?? "NOT STARTED"}
                    </Badge>
                    <span className="text-muted-foreground text-xs">{story.title}</span>
                  </div>
                </CardContent>
              </Card>

              {Array.isArray(scenes) && scenes.length > 0 && (
                <Card glass>
                  <CardHeader>
                    <CardTitle className="text-base">Scene Timeline</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-2 overflow-x-auto pb-2">
                      {scenes.map((scene, i) => (
                        <motion.div
                          key={scene.id ?? i}
                          className="shrink-0 w-32"
                          whileHover={{ scale: 1.02 }}
                        >
                          <div className="overflow-hidden rounded-lg border border-border/50 aspect-video bg-muted/30">
                            {scene.imageUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={scene.imageUrl} alt="" className="h-full w-full object-cover" />
                            )}
                          </div>
                          <p className="text-muted-foreground mt-1 text-xs font-mono">
                            {scene.startTime.toFixed(1)}s – {scene.endTime.toFixed(1)}s
                          </p>
                          {scene.caption && (
                            <p className="text-xs line-clamp-2">{scene.caption}</p>
                          )}
                        </motion.div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              <Card glass>
                <div className="flex border-b border-border/50 overflow-x-auto">
                  {TABS.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={cn(
                        "flex items-center gap-2 px-4 py-3 text-sm font-medium transition-colors whitespace-nowrap",
                        activeTab === tab.id
                          ? "border-b-2 border-brand-500 text-brand-400"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <tab.icon className="h-4 w-4" />
                      {tab.label}
                    </button>
                  ))}
                </div>
                <CardContent className="pt-6">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeTab}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                    >
                      {activeTab === "script" && (
                        <div className="space-y-4">
                          <div className="rounded-lg bg-brand-600/5 border border-brand-500/20 p-4">
                            <p className="text-xs text-brand-400 uppercase">Hook</p>
                            <p className="mt-1">{story.hook}</p>
                          </div>
                          <p className="whitespace-pre-wrap text-sm leading-relaxed">{story.script}</p>
                        </div>
                      )}
                      {activeTab === "audio" && (
                        <div className="py-8 text-center">
                          {(video?.audioTrack || audioAsset?.url) ? (
                            <audio controls src={video?.audioTrack || audioAsset?.url} className="mx-auto w-full max-w-md" />
                          ) : (
                            <>
                              <Mic className="mx-auto h-10 w-10 text-muted-foreground/40" />
                              <p className="text-muted-foreground mt-2 text-sm">No audio generated yet</p>
                            </>
                          )}
                        </div>
                      )}
                      {activeTab === "video" && (
                        <div className="flex justify-center">
                          {video?.url ? (
                            <video src={video.url} controls className="max-h-96 rounded-lg" />
                          ) : (
                            <div className="py-12 text-center">
                              <Play className="mx-auto h-10 w-10 text-muted-foreground/40" />
                              <p className="text-muted-foreground mt-2 text-sm">Video not rendered</p>
                            </div>
                          )}
                        </div>
                      )}
                      {activeTab === "thumbnail" && (
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          {story.thumbnails?.length ? story.thumbnails.map((t) => (
                            <div key={t.id} className={`rounded-lg overflow-hidden border-2 ${t.isSelected ? "border-brand-500" : "border-transparent"}`}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={t.url} alt="" className="aspect-video w-full object-cover" />
                            </div>
                          )) : (
                            <p className="text-muted-foreground col-span-full py-8 text-center text-sm">No thumbnails</p>
                          )}
                        </div>
                      )}
                      {activeTab === "captions" && (
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                          {story.captions?.length ? story.captions.map((c) => (
                            <div key={c.id} className="flex gap-3 rounded-lg bg-muted/30 px-3 py-2 text-sm">
                              <span className="text-muted-foreground font-mono text-xs shrink-0">
                                {c.startTime.toFixed(1)}s
                              </span>
                              <span>{c.text}</span>
                              <ChevronRight className="h-4 w-4 text-muted-foreground ml-auto shrink-0" />
                            </div>
                          )) : (
                            <p className="text-muted-foreground py-8 text-center text-sm">No captions</p>
                          )}
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </CardContent>
              </Card>
            </>
          ) : (
            <Card glass>
              <CardContent className="py-16 text-center">
                <Film className="mx-auto h-12 w-12 text-muted-foreground/40" />
                <p className="mt-4 text-muted-foreground">Select a story to open in the studio</p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
