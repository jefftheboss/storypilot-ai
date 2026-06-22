"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import {
  Workflow, Plus, Play, Loader2, Zap, X,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";

interface WorkflowItem {
  id: string;
  name: string;
  description?: string | null;
  isActive: boolean;
  trigger: string;
  runCount: number;
  lastRunAt?: string | null;
  _count?: { stories: number };
  executions?: Array<{ id: string; status: string; startedAt: string }>;
}

const TRIGGERS = [
  "TREND_SCORE", "SCHEDULE", "MANUAL", "STORY_APPROVED", "ANALYTICS_THRESHOLD",
];

export default function WorkflowsPage() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [trigger, setTrigger] = useState("MANUAL");

  const { data: workflows, isLoading } = useQuery({
    queryKey: ["workflows"],
    queryFn: async () => {
      const res = await fetch("/api/workflows");
      const json = await res.json();
      return (json.data ?? []) as WorkflowItem[];
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: string; isActive: boolean }) => {
      const res = await fetch("/api/workflows", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowId: id, isActive }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workflows"] }),
  });

  const executeMutation = useMutation({
    mutationFn: async (workflowId: string) => {
      const res = await fetch("/api/workflows", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "execute", workflowId }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["workflows"] }),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description: description || undefined,
          trigger,
          conditions: [],
          actions: [{ type: "generate_story", params: {} }],
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["workflows"] });
      setShowCreate(false);
      setName("");
      setDescription("");
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Workflow className="h-8 w-8 text-brand-500" />
            Workflows
          </h1>
          <p className="text-muted-foreground mt-1">
            Automate your content pipeline with custom triggers and actions
          </p>
        </div>
        <Button variant="brand" className="gap-2" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" />
          Create Workflow
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 w-full rounded-xl" />)}
        </div>
      ) : !workflows?.length ? (
        <Card glass>
          <CardContent className="py-16 text-center">
            <Zap className="mx-auto h-12 w-12 text-muted-foreground/40" />
            <p className="mt-4 text-lg font-medium">No workflows yet</p>
            <Button variant="brand" className="mt-4 gap-2" onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" />
              Create Your First Workflow
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {workflows.map((wf, i) => (
            <motion.div
              key={wf.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <Card glass className="hover:border-brand-500/20 transition-colors">
                <CardContent className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-600/10">
                      <Zap className="h-5 w-5 text-brand-500" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold">{wf.name}</h3>
                        <Badge variant={wf.isActive ? "success" : "secondary"}>
                          {wf.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </div>
                      {wf.description && (
                        <p className="text-muted-foreground mt-0.5 text-sm">{wf.description}</p>
                      )}
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge variant="outline" className="text-xs">
                          {wf.trigger.replace(/_/g, " ")}
                        </Badge>
                        <span className="text-muted-foreground text-xs">
                          {wf.runCount} runs · {wf._count?.stories ?? 0} stories
                        </span>
                        {wf.lastRunAt && (
                          <span className="text-muted-foreground text-xs">
                            Last: {new Date(wf.lastRunAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => toggleMutation.mutate({ id: wf.id, isActive: !wf.isActive })}
                      className={`relative h-6 w-11 rounded-full transition-colors ${
                        wf.isActive ? "bg-brand-600" : "bg-muted"
                      }`}
                      disabled={toggleMutation.isPending}
                    >
                      <span
                        className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                          wf.isActive ? "left-[22px]" : "left-0.5"
                        }`}
                      />
                    </button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1"
                      disabled={executeMutation.isPending || !wf.isActive}
                      onClick={() => executeMutation.mutate(wf.id)}
                    >
                      {executeMutation.isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                      Execute
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md"
            >
              <Card glass>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Create Workflow</CardTitle>
                    <CardDescription>Set up a new automation workflow</CardDescription>
                  </div>
                  <Button variant="ghost" size="icon" onClick={() => setShowCreate(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <label className="text-sm font-medium mb-1 block">Name</label>
                    <Input
                      placeholder="Daily Trend Story"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Description</label>
                    <Input
                      placeholder="Optional description..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-1 block">Trigger</label>
                    <select
                      value={trigger}
                      onChange={(e) => setTrigger(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
                    >
                      {TRIGGERS.map((t) => (
                        <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
                      ))}
                    </select>
                  </div>
                  {createMutation.isError && (
                    <p className="text-destructive text-sm">
                      {(createMutation.error as Error).message}
                    </p>
                  )}
                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="brand"
                      className="flex-1"
                      disabled={!name || createMutation.isPending}
                      onClick={() => createMutation.mutate()}
                    >
                      {createMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Create"
                      )}
                    </Button>
                    <Button variant="outline" onClick={() => setShowCreate(false)}>Cancel</Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
