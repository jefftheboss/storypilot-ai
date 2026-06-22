"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  format, startOfWeek, endOfWeek, addDays, isSameDay, parseISO,
} from "date-fns";
import { motion } from "framer-motion";
import {
  Calendar, ChevronLeft, ChevronRight, Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useCalendarStore } from "@/stores/app-store";
import Link from "next/link";

interface ScheduleItem {
  id: string;
  scheduledAt: string;
  status: string;
  platform: string;
  story: { id: string; title: string; status: string; category: string };
  channel: { id: string; name: string; platform: string };
  video?: { id: string; url: string; renderStatus: string } | null;
}

function scheduleVariant(status: string) {
  if (status === "PUBLISHED") return "success";
  if (status === "FAILED") return "destructive";
  if (status === "PROCESSING" || status === "QUEUED") return "warning";
  if (status === "CANCELLED") return "secondary";
  return "brand";
}

export default function CalendarPage() {
  const { selectedDate, setSelectedDate } = useCalendarStore();

  const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekEnd = endOfWeek(selectedDate, { weekStartsOn: 1 });
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

  const { data: schedules, isLoading } = useQuery({
    queryKey: ["schedules", weekStart.toISOString(), weekEnd.toISOString()],
    queryFn: async () => {
      const params = new URLSearchParams({
        start: weekStart.toISOString(),
        end: weekEnd.toISOString(),
      });
      const res = await fetch(`/api/schedules?${params}`);
      const json = await res.json();
      return (json.data ?? []) as ScheduleItem[];
    },
  });

  const schedulesByDay = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    weekDays.forEach((day) => {
      map.set(format(day, "yyyy-MM-dd"), []);
    });
    schedules?.forEach((s) => {
      const key = format(parseISO(s.scheduledAt), "yyyy-MM-dd");
      if (map.has(key)) map.get(key)!.push(s);
    });
    return map;
  }, [schedules, weekDays]);

  const prevWeek = () => setSelectedDate(addDays(selectedDate, -7));
  const nextWeek = () => setSelectedDate(addDays(selectedDate, 7));
  const today = new Date();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
            <Calendar className="h-8 w-8 text-brand-500" />
            Content Calendar
          </h1>
          <p className="text-muted-foreground mt-1">
            Week of {format(weekStart, "MMM d")} – {format(weekEnd, "MMM d, yyyy")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={prevWeek}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setSelectedDate(new Date())}>
            Today
          </Button>
          <Button variant="outline" size="icon" onClick={nextWeek}>
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-7">
        {weekDays.map((day, i) => {
          const key = format(day, "yyyy-MM-dd");
          const daySchedules = schedulesByDay.get(key) ?? [];
          const isToday = isSameDay(day, today);

          return (
            <motion.div
              key={key}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <Card glass className={isToday ? "border-brand-500/50" : ""}>
                <CardHeader className="p-3 pb-2">
                  <div className="flex items-center justify-between">
                    <span className="text-muted-foreground text-xs uppercase">
                      {format(day, "EEE")}
                    </span>
                    {isToday && <Badge variant="brand" className="text-xs px-1.5">Today</Badge>}
                  </div>
                  <CardTitle className="text-lg">{format(day, "d")}</CardTitle>
                </CardHeader>
                <CardContent className="p-3 pt-0 space-y-2 min-h-[120px]">
                  {isLoading ? (
                    <Skeleton className="h-16 w-full" />
                  ) : daySchedules.length === 0 ? (
                    <p className="text-muted-foreground text-xs py-4 text-center">No posts</p>
                  ) : (
                    daySchedules.map((item) => (
                      <Link key={item.id} href={`/dashboard/review/${item.story.id}`}>
                        <div className="rounded-lg border border-border/50 p-2 hover:border-brand-500/30 transition-colors cursor-pointer">
                          <p className="text-xs font-medium line-clamp-2">{item.story.title}</p>
                          <div className="mt-1.5 flex items-center justify-between gap-1">
                            <span className="text-muted-foreground flex items-center gap-0.5 text-[10px]">
                              <Clock className="h-2.5 w-2.5" />
                              {format(parseISO(item.scheduledAt), "h:mm a")}
                            </span>
                            <Badge variant={scheduleVariant(item.status) as "success" | "destructive" | "warning" | "secondary" | "brand"} className="text-[10px] px-1">
                              {item.status}
                            </Badge>
                          </div>
                          <p className="text-muted-foreground mt-1 text-[10px]">
                            {item.channel.name} · {item.platform}
                          </p>
                        </div>
                      </Link>
                    ))
                  )}
                </CardContent>
              </Card>
            </motion.div>
          );
        })}
      </div>

      <Card glass>
        <CardHeader>
          <CardTitle>All Scheduled This Week</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-14 w-full" />)}
            </div>
          ) : !schedules?.length ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              No scheduled content this week
            </p>
          ) : (
            <div className="space-y-2">
              {schedules.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-lg border border-border/50 p-3"
                >
                  <div>
                    <p className="font-medium text-sm">{item.story.title}</p>
                    <p className="text-muted-foreground text-xs">
                      {format(parseISO(item.scheduledAt), "EEEE, MMM d · h:mm a")} · {item.channel.name}
                    </p>
                  </div>
                  <Badge variant={scheduleVariant(item.status) as "success" | "destructive" | "warning" | "secondary" | "brand"}>
                    {item.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
