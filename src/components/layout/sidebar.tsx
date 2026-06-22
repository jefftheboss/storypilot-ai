"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";
import { useAppStore } from "@/stores/app-store";
import {
  LayoutDashboard,
  Sparkles,
  Film,
  Calendar,
  TrendingUp,
  BarChart3,
  Workflow,
  Settings,
  ChevronLeft,
  Zap,
  DollarSign,
  Bell,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const navigation = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { name: "Stories", href: "/dashboard/stories", icon: Sparkles },
  { name: "AI Studio", href: "/dashboard/studio", icon: Film },
  { name: "Review", href: "/dashboard/review", icon: Bell },
  { name: "Calendar", href: "/dashboard/calendar", icon: Calendar },
  { name: "Trends", href: "/dashboard/trends", icon: TrendingUp },
  { name: "Analytics", href: "/dashboard/analytics", icon: BarChart3 },
  { name: "Monetization", href: "/dashboard/monetization", icon: DollarSign },
  { name: "Workflows", href: "/dashboard/workflows", icon: Workflow },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
];

export function Sidebar() {
  const pathname = usePathname();
  const { sidebarOpen, toggleSidebar } = useAppStore();

  return (
    <aside
      className={cn(
        "fixed left-0 top-0 z-40 h-screen border-r border-border/50 bg-background/80 backdrop-blur-xl transition-all duration-300",
        sidebarOpen ? "w-64" : "w-[72px]"
      )}
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 items-center justify-between border-b border-border/50 px-4">
          <Link href="/dashboard" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600">
              <Zap className="h-4 w-4 text-white" />
            </div>
            {sidebarOpen && (
              <span className="text-lg font-bold tracking-tight">
                Story<span className="text-brand-500">Pilot</span>
              </span>
            )}
          </Link>
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className={cn(!sidebarOpen && "mx-auto")}
          >
            <ChevronLeft
              className={cn("h-4 w-4 transition-transform", !sidebarOpen && "rotate-180")}
            />
          </Button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navigation.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all",
                  isActive
                    ? "bg-brand-600/10 text-brand-500"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  !sidebarOpen && "justify-center px-2"
                )}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                {sidebarOpen && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        {sidebarOpen && (
          <div className="border-t border-border/50 p-4">
            <div className="rounded-lg bg-brand-600/10 p-3">
              <p className="text-xs font-medium text-brand-500">Pro Plan</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Unlimited stories & AI generation
              </p>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
