"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { motion } from "framer-motion";
import {
  Settings, Sun, Moon, Monitor, Youtube, Link2, Unlink, Loader2,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { STORY_CATEGORIES, STORY_DURATIONS, VOICE_TYPES } from "@/types";
import { cn } from "@/lib/utils";

const SETTINGS_KEY = "storypilot-user-settings";

interface LocalSettings {
  defaultCategory: string;
  defaultDuration: string;
  defaultVoice: string;
}

function loadSettings(): LocalSettings {
  if (typeof window === "undefined") {
    return {
      defaultCategory: STORY_CATEGORIES[3].value,
      defaultDuration: STORY_DURATIONS[1].value,
      defaultVoice: VOICE_TYPES[3].value,
    };
  }
  try {
    const stored = localStorage.getItem(SETTINGS_KEY);
    if (stored) return JSON.parse(stored);
  } catch { /* ignore */ }
  return {
    defaultCategory: STORY_CATEGORIES[3].value,
    defaultDuration: STORY_DURATIONS[1].value,
    defaultVoice: VOICE_TYPES[3].value,
  };
}

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<LocalSettings>(loadSettings);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  const { data: channels, isLoading } = useQuery({
    queryKey: ["settings-channels"],
    queryFn: async () => {
      const res = await fetch("/api/channels");
      const json = await res.json();
      return json.data ?? [];
    },
  });

  const connectMutation = useMutation({
    mutationFn: async (platform: "youtube" | "tiktok") => {
      const res = await fetch(`/api/channels?platform=${platform}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      if (json.data?.authUrl) {
        window.location.href = json.data.authUrl;
      }
      return json.data;
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async (channelId: string) => {
      const res = await fetch(`/api/channels?channelId=${channelId}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["settings-channels"] }),
  });

  const saveSettings = (updates: Partial<LocalSettings>) => {
    const next = { ...settings, ...updates };
    setSettings(next);
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };

  const themeOptions = [
    { value: "light", label: "Light", icon: Sun },
    { value: "dark", label: "Dark", icon: Moon },
    { value: "system", label: "System", icon: Monitor },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Settings className="h-8 w-8 text-brand-500" />
          Settings
        </h1>
        <p className="text-muted-foreground mt-1">
          Customize your StoryPilot experience
        </p>
      </div>

      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
        <Card glass>
          <CardHeader>
            <CardTitle>Appearance</CardTitle>
            <CardDescription>Choose your preferred theme</CardDescription>
          </CardHeader>
          <CardContent>
            {mounted && (
              <div className="grid grid-cols-3 gap-3">
                {themeOptions.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setTheme(opt.value)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-lg border p-4 transition-all",
                      theme === opt.value
                        ? "border-brand-500 bg-brand-600/10 text-brand-400"
                        : "border-border/50 hover:border-brand-500/30"
                    )}
                  >
                    <opt.icon className="h-5 w-5" />
                    <span className="text-sm font-medium">{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </motion.div>

      <Card glass>
        <CardHeader>
          <CardTitle>Default Story Settings</CardTitle>
          <CardDescription>Pre-fill values when creating new stories</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <label className="text-sm font-medium mb-1 block">Default Category</label>
            <select
              value={settings.defaultCategory}
              onChange={(e) => saveSettings({ defaultCategory: e.target.value })}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              {STORY_CATEGORIES.map((cat) => (
                <option key={cat.value} value={cat.value}>
                  {cat.icon} {cat.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Default Duration</label>
            <select
              value={settings.defaultDuration}
              onChange={(e) => saveSettings({ defaultDuration: e.target.value })}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              {STORY_DURATIONS.map((dur) => (
                <option key={dur.value} value={dur.value}>{dur.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Default Voice</label>
            <select
              value={settings.defaultVoice}
              onChange={(e) => saveSettings({ defaultVoice: e.target.value })}
              className="h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
            >
              {VOICE_TYPES.map((v) => (
                <option key={v.value} value={v.value}>{v.label}</option>
              ))}
            </select>
          </div>
        </CardContent>
      </Card>

      <Card glass>
        <CardHeader>
          <CardTitle>Channel Connections</CardTitle>
          <CardDescription>Connect YouTube and TikTok accounts for publishing</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : (
            <>
              {channels?.map((ch: {
                id: string; name: string; platform: string;
                isConnected: boolean; handle?: string;
              }) => (
                <div
                  key={ch.id}
                  className="flex items-center justify-between rounded-lg border border-border/50 p-4"
                >
                  <div className="flex items-center gap-3">
                    {ch.platform === "YOUTUBE" ? (
                      <Youtube className="h-5 w-5 text-red-500" />
                    ) : (
                      <Link2 className="h-5 w-5" />
                    )}
                    <div>
                      <p className="font-medium text-sm">{ch.name}</p>
                      {ch.handle && (
                        <p className="text-muted-foreground text-xs">@{ch.handle}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={ch.isConnected ? "success" : "secondary"}>
                      {ch.isConnected ? "Connected" : "Disconnected"}
                    </Badge>
                    {ch.isConnected && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="gap-1 text-destructive"
                        disabled={disconnectMutation.isPending}
                        onClick={() => disconnectMutation.mutate(ch.id)}
                      >
                        <Unlink className="h-3 w-3" />
                        Disconnect
                      </Button>
                    )}
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap gap-3 pt-2">
                <Button
                  variant="outline"
                  className="gap-2"
                  disabled={connectMutation.isPending}
                  onClick={() => connectMutation.mutate("youtube")}
                >
                  {connectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Youtube className="h-4 w-4 text-red-500" />
                  )}
                  Connect YouTube
                </Button>
                <Button
                  variant="outline"
                  className="gap-2"
                  disabled={connectMutation.isPending}
                  onClick={() => connectMutation.mutate("tiktok")}
                >
                  {connectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Link2 className="h-4 w-4" />
                  )}
                  Connect TikTok
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
