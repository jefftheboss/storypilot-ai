"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface AppState {
  sidebarOpen: boolean;
  activeChannelId: string | null;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setActiveChannel: (channelId: string | null) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      sidebarOpen: true,
      activeChannelId: null,
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
      setActiveChannel: (channelId) => set({ activeChannelId: channelId }),
    }),
    { name: "storypilot-app" }
  )
);

interface StudioState {
  selectedStoryId: string | null;
  renderProgress: number;
  activeTab: "script" | "audio" | "video" | "thumbnail" | "captions";
  setSelectedStory: (id: string | null) => void;
  setRenderProgress: (progress: number) => void;
  setActiveTab: (tab: StudioState["activeTab"]) => void;
}

export const useStudioStore = create<StudioState>((set) => ({
  selectedStoryId: null,
  renderProgress: 0,
  activeTab: "script",
  setSelectedStory: (id) => set({ selectedStoryId: id }),
  setRenderProgress: (progress) => set({ renderProgress: progress }),
  setActiveTab: (tab) => set({ activeTab: tab }),
}));

interface CalendarState {
  view: "day" | "week" | "month";
  selectedDate: Date;
  setView: (view: CalendarState["view"]) => void;
  setSelectedDate: (date: Date) => void;
}

export const useCalendarStore = create<CalendarState>((set) => ({
  view: "week",
  selectedDate: new Date(),
  setView: (view) => set({ view }),
  setSelectedDate: (date) => set({ selectedDate: date }),
}));
