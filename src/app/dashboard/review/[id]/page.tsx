"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowLeft, Check, X, Edit3, RefreshCw, Loader2,
  Hash, Play, Image as ImageIcon, AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { ScoreRing } from "@/components/dashboard/score-ring";
import { STORY_CATEGORIES } from "@/types";

interface StoryDetail {
  id: string;
  title: string;
  hook: string;
  script: string;
  description?: string | null;
  hashtags: string[];
  status: string;
  category: string;
  duration: string;
  retentionScore?: number | null;
  viralityScore?: number | null;
  emotionalScore?: number | null;
  engagementScore?: number | null;
  thumbnailText?: string | null;
  videos?: Array<{ id: string; url: string; renderStatus: string; renderProgress: number }>;
  thumbnails?: Array<{ id: string; url: string; isSelected: boolean; text?: string | null }>;
  captions?: Array<{ id: string; text: string; startTime: number; endTime: number }>;
  aiReviews?: Array<{
    weakHooks: string[];
    boringSections: string[];
    improvements: Record<string, string>;
    improvedScript?: string | null;
  }>;
}

export default function ReviewDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editHook, setEditHook] = useState("");
  const [editScript, setEditScript] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  const { data: story, isLoading } = useQuery({
    queryKey: ["story", id],
    queryFn: async () => {
      const res = await fetch(`/api/stories/${id}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as StoryDetail;
    },
    enabled: !!id,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["story", id] });
    queryClient.invalidateQueries({ queryKey: ["review-stories"] });
    queryClient.invalidateQueries({ queryKey: ["stories"] });
  };

  const actionMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await fetch(`/api/stories/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    onSuccess: invalidate,
  });

  const patchMutation = useMutation({
    mutationFn: async (body: Record<string, unknown>) => {
      const res = await fetch(`/api/stories/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    onSuccess: () => {
      invalidate();
      setEditing(false);
    },
  });

  const startEdit = () => {
    if (!story) return;
    setEditTitle(story.title);
    setEditHook(story.hook);
    setEditScript(story.script);
    setEditing(true);
  };

  const saveEdit = () => {
    patchMutation.mutate({ title: editTitle, hook: editHook, script: editScript });
  };

  const latestVideo = story?.videos?.[0];
  const aiReview = story?.aiReviews?.[0];
  const isPending = actionMutation.isPending || patchMutation.isPending;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid gap-6 lg:grid-cols-3">
          <Skeleton className="h-48 lg:col-span-2" />
          <Skeleton className="h-48" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (!story) {
    return (
      <div className="py-16 text-center">
        <p className="text-lg font-medium">Story not found</p>
        <Link href="/dashboard/review">
          <Button variant="brand" className="mt-4">Back to Review</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard/review">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight">
                {editing ? "Edit Story" : story.title}
              </h1>
              <Badge variant={
                story.status === "APPROVED" ? "success" :
                story.status === "PENDING_REVIEW" ? "warning" : "secondary"
              }>
                {story.status.replace(/_/g, " ")}
              </Badge>
            </div>
            <p className="text-muted-foreground mt-0.5 text-sm">
              {STORY_CATEGORIES.find((c) => c.value === story.category)?.icon}{" "}
              {story.category.replace(/_/g, " ")} · {story.duration.replace(/_/g, " ").toLowerCase()}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {editing ? (
            <>
              <Button variant="brand" size="sm" onClick={saveEdit} disabled={isPending}>
                {patchMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
              <Button variant="outline" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
            </>
          ) : (
            <>
              <Button variant="outline" size="sm" className="gap-1" onClick={startEdit}>
                <Edit3 className="h-3 w-3" /> Edit
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="gap-1"
                disabled={isPending}
                onClick={() => actionMutation.mutate({ action: "regenerate", component: "script" })}
              >
                <RefreshCw className="h-3 w-3" /> Regenerate
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="gap-1"
                onClick={() => setShowReject(true)}
              >
                <X className="h-3 w-3" /> Reject
              </Button>
              <Button
                variant="brand"
                size="sm"
                className="gap-1"
                disabled={isPending}
                onClick={() => actionMutation.mutate({ action: "approve" })}
              >
                {actionMutation.isPending ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Check className="h-3 w-3" />
                )}
                Approve
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { score: story.retentionScore, label: "Retention" },
          { score: story.viralityScore, label: "Virality" },
          { score: story.emotionalScore, label: "Emotional" },
          { score: story.engagementScore, label: "Engagement" },
        ].map(({ score, label }) => (
          <Card glass key={label}>
            <CardContent className="flex justify-center py-6">
              <ScoreRing score={score ?? 0} label={label} />
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card glass>
            <CardHeader>
              <CardTitle>Script & Hook</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {editing ? (
                <>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Title</label>
                    <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Hook</label>
                    <textarea
                      value={editHook}
                      onChange={(e) => setEditHook(e.target.value)}
                      rows={2}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Script</label>
                    <textarea
                      value={editScript}
                      onChange={(e) => setEditScript(e.target.value)}
                      rows={12}
                      className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-lg bg-brand-600/5 border border-brand-500/20 p-4">
                    <p className="text-xs font-medium text-brand-400 uppercase tracking-wide">Hook</p>
                    <p className="mt-1 font-medium">{story.hook}</p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">Full Script</p>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{story.script}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {aiReview && (aiReview.weakHooks.length > 0 || aiReview.boringSections.length > 0) && (
            <Card glass>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  AI Feedback
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {aiReview.weakHooks.map((h, i) => (
                  <p key={i} className="text-sm text-yellow-500/90">Weak hook: {h}</p>
                ))}
                {aiReview.boringSections.map((s, i) => (
                  <p key={i} className="text-sm text-muted-foreground">Boring section: {s}</p>
                ))}
              </CardContent>
            </Card>
          )}

          {story.captions && story.captions.length > 0 && (
            <Card glass>
              <CardHeader>
                <CardTitle>Captions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {story.captions.map((cap) => (
                    <div key={cap.id} className="flex gap-3 rounded-lg bg-muted/30 px-3 py-2 text-sm">
                      <span className="text-muted-foreground shrink-0 font-mono text-xs">
                        {cap.startTime.toFixed(1)}s
                      </span>
                      <span>{cap.text}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card glass>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Play className="h-4 w-4" /> Video Preview
              </CardTitle>
            </CardHeader>
            <CardContent>
              {latestVideo?.url ? (
                <div className="overflow-hidden rounded-lg bg-black aspect-[9/16] max-h-80">
                  <video
                    src={latestVideo.url}
                    controls
                    className="h-full w-full object-contain"
                  />
                </div>
              ) : (
                <div className="flex aspect-[9/16] max-h-80 items-center justify-center rounded-lg bg-muted/30">
                  <div className="text-center">
                    <Play className="mx-auto h-8 w-8 text-muted-foreground/40" />
                    <p className="text-muted-foreground mt-2 text-sm">No video yet</p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3"
                      disabled={isPending}
                      onClick={() => actionMutation.mutate({ action: "generate_media" })}
                    >
                      Generate Media
                    </Button>
                  </div>
                </div>
              )}
              {latestVideo && (
                <p className="text-muted-foreground mt-2 text-xs text-center">
                  {latestVideo.renderStatus} · {latestVideo.renderProgress}%
                </p>
              )}
            </CardContent>
          </Card>

          <Card glass>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ImageIcon className="h-4 w-4" /> Thumbnails
              </CardTitle>
            </CardHeader>
            <CardContent>
              {story.thumbnails && story.thumbnails.length > 0 ? (
                <div className="grid grid-cols-2 gap-2">
                  {story.thumbnails.map((thumb) => (
                    <div
                      key={thumb.id}
                      className={`overflow-hidden rounded-lg border-2 ${
                        thumb.isSelected ? "border-brand-500" : "border-transparent"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={thumb.url} alt="" className="aspect-video w-full object-cover" />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground text-sm text-center py-4">No thumbnails</p>
              )}
            </CardContent>
          </Card>

          <Card glass>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Hash className="h-4 w-4" /> Hashtags
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {story.hashtags.map((tag) => (
                  <Badge key={tag} variant="secondary">{tag}</Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {showReject && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
        >
          <Card glass className="w-full max-w-md">
            <CardHeader>
              <CardTitle>Reject Story</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                placeholder="Reason for rejection..."
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  className="flex-1"
                  disabled={isPending}
                  onClick={() => {
                    actionMutation.mutate(
                      { action: "reject", reason: rejectReason || "Rejected by reviewer" },
                      { onSuccess: () => router.push("/dashboard/review") }
                    );
                  }}
                >
                  Confirm Reject
                </Button>
                <Button variant="outline" onClick={() => setShowReject(false)}>Cancel</Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
