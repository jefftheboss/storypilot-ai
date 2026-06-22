"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Shield, Users, FileText, Server, AlertTriangle,
  Activity, Database,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { StatsCard } from "@/components/dashboard/stats-card";
import { Progress } from "@/components/ui/progress";

type AdminTab = "overview" | "users" | "errors";

export default function AdminPage() {
  const [tab, setTab] = useState<AdminTab>("overview");

  const { data: overview, isLoading: overviewLoading } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: async () => {
      const res = await fetch("/api/admin?type=overview");
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as {
        users: number;
        stories: number;
        queues: Record<string, { waiting: number; active: number; completed: number; failed: number }>;
        services: { ollama: { healthy: boolean; models?: string[] } };
      };
    },
  });

  const { data: users, isLoading: usersLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const res = await fetch("/api/admin?type=users");
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as Array<{
        id: string;
        email: string;
        name?: string | null;
        role: string;
        plan: string;
        isActive: boolean;
        createdAt: string;
        lastLoginAt?: string | null;
        _count: { stories: number; channels: number };
      }>;
    },
    enabled: tab === "users" || tab === "overview",
  });

  const { data: errors, isLoading: errorsLoading } = useQuery({
    queryKey: ["admin-errors"],
    queryFn: async () => {
      const res = await fetch("/api/admin?type=errors");
      const json = await res.json();
      if (!json.success) throw new Error(json.error);
      return json.data as Array<{
        id: string;
        platform: string;
        status: string;
        errorMessage?: string | null;
        createdAt: string;
      }>;
    },
    enabled: tab === "errors",
  });

  const queueEntries = overview?.queues ? Object.entries(overview.queues) : [];
  const totalQueueJobs = queueEntries.reduce(
    (sum, [, q]) => sum + q.waiting + q.active + q.failed,
    0
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
          <Shield className="h-8 w-8 text-brand-500" />
          Admin Panel
        </h1>
        <p className="text-muted-foreground mt-1">
          System overview, user management, and error monitoring
        </p>
      </div>

      <div className="flex gap-2 border-b border-border/50 pb-2">
        {(["overview", "users", "errors"] as AdminTab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-4 py-2 text-sm font-medium capitalize transition-colors ${
              tab === t
                ? "bg-brand-600/10 text-brand-400"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {(tab === "overview") && (
        <>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatsCard title="Total Users" value={overview?.users ?? 0} icon={Users} loading={overviewLoading} />
            <StatsCard title="Total Stories" value={overview?.stories ?? 0} icon={FileText} loading={overviewLoading} />
            <StatsCard title="Queue Jobs" value={totalQueueJobs} icon={Database} loading={overviewLoading} />
            <StatsCard
              title="Ollama AI"
              value={overview?.services?.ollama?.healthy ? "Healthy" : "Down"}
              icon={Activity}
              loading={overviewLoading}
              changeType={overview?.services?.ollama?.healthy ? "positive" : "negative"}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card glass>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Server className="h-4 w-4" /> Queue Stats
                </CardTitle>
              </CardHeader>
              <CardContent>
                {overviewLoading ? (
                  <Skeleton className="h-48 w-full" />
                ) : queueEntries.length === 0 ? (
                  <p className="text-muted-foreground text-sm py-8 text-center">No queue data</p>
                ) : (
                  <div className="space-y-4">
                    {queueEntries.map(([name, stats]) => {
                      const total = stats.waiting + stats.active + stats.completed + stats.failed;
                      const activePct = total > 0 ? ((stats.active + stats.waiting) / total) * 100 : 0;
                      return (
                        <div key={name}>
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium">{name.replace(/_/g, " ")}</span>
                            <div className="flex gap-2">
                              <Badge variant="secondary" className="text-xs">{stats.waiting} waiting</Badge>
                              <Badge variant="warning" className="text-xs">{stats.active} active</Badge>
                              {stats.failed > 0 && (
                                <Badge variant="destructive" className="text-xs">{stats.failed} failed</Badge>
                              )}
                            </div>
                          </div>
                          <Progress value={activePct} className="h-2" />
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card glass>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Activity className="h-4 w-4" /> System Health
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-border/50 p-4">
                  <div>
                    <p className="font-medium text-sm">Ollama AI Service</p>
                    <p className="text-muted-foreground text-xs">
                      {overview?.services?.ollama?.models?.length
                        ? `${overview.services.ollama.models.length} models loaded`
                        : "Local LLM inference"}
                    </p>
                  </div>
                  <Badge variant={overview?.services?.ollama?.healthy ? "success" : "destructive"}>
                    {overview?.services?.ollama?.healthy ? "Online" : "Offline"}
                  </Badge>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border/50 p-4">
                  <div>
                    <p className="font-medium text-sm">Job Queues</p>
                    <p className="text-muted-foreground text-xs">{queueEntries.length} active queues</p>
                  </div>
                  <Badge variant={totalQueueJobs < 100 ? "success" : "warning"}>
                    {totalQueueJobs} jobs
                  </Badge>
                </div>
                <div className="flex items-center justify-between rounded-lg border border-border/50 p-4">
                  <div>
                    <p className="font-medium text-sm">Database</p>
                    <p className="text-muted-foreground text-xs">PostgreSQL via Prisma</p>
                  </div>
                  <Badge variant="success">Connected</Badge>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card glass>
            <CardHeader>
              <CardTitle>Recent Users</CardTitle>
            </CardHeader>
            <CardContent>
              {usersLoading ? (
                <Skeleton className="h-32 w-full" />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/50 text-left text-muted-foreground">
                        <th className="pb-3 pr-4 font-medium">User</th>
                        <th className="pb-3 pr-4 font-medium">Role</th>
                        <th className="pb-3 pr-4 font-medium">Plan</th>
                        <th className="pb-3 pr-4 font-medium">Stories</th>
                        <th className="pb-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users?.slice(0, 5).map((user) => (
                        <tr key={user.id} className="border-b border-border/30">
                          <td className="py-3 pr-4">
                            <p className="font-medium">{user.name ?? "—"}</p>
                            <p className="text-muted-foreground text-xs">{user.email}</p>
                          </td>
                          <td className="py-3 pr-4">
                            <Badge variant="outline">{user.role}</Badge>
                          </td>
                          <td className="py-3 pr-4">{user.plan}</td>
                          <td className="py-3 pr-4">{user._count.stories}</td>
                          <td className="py-3">
                            <Badge variant={user.isActive ? "success" : "secondary"}>
                              {user.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}

      {tab === "users" && (
        <Card glass>
          <CardHeader>
            <CardTitle>All Users</CardTitle>
          </CardHeader>
          <CardContent>
            {usersLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/50 text-left text-muted-foreground">
                      <th className="pb-3 pr-4 font-medium">User</th>
                      <th className="pb-3 pr-4 font-medium">Role</th>
                      <th className="pb-3 pr-4 font-medium">Plan</th>
                      <th className="pb-3 pr-4 font-medium">Stories</th>
                      <th className="pb-3 pr-4 font-medium">Channels</th>
                      <th className="pb-3 pr-4 font-medium">Joined</th>
                      <th className="pb-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users?.map((user, i) => (
                      <motion.tr
                        key={user.id}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: i * 0.02 }}
                        className="border-b border-border/30"
                      >
                        <td className="py-3 pr-4">
                          <p className="font-medium">{user.name ?? "—"}</p>
                          <p className="text-muted-foreground text-xs">{user.email}</p>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant="outline">{user.role}</Badge>
                        </td>
                        <td className="py-3 pr-4">{user.plan}</td>
                        <td className="py-3 pr-4">{user._count.stories}</td>
                        <td className="py-3 pr-4">{user._count.channels}</td>
                        <td className="py-3 pr-4 text-muted-foreground text-xs">
                          {new Date(user.createdAt).toLocaleDateString()}
                        </td>
                        <td className="py-3">
                          <Badge variant={user.isActive ? "success" : "secondary"}>
                            {user.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {tab === "errors" && (
        <Card glass>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-red-500" />
              Error Logs
            </CardTitle>
          </CardHeader>
          <CardContent>
            {errorsLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : !errors?.length ? (
              <p className="text-muted-foreground py-8 text-center text-sm">No errors logged</p>
            ) : (
              <div className="space-y-3">
                {errors.map((err, i) => (
                  <motion.div
                    key={err.id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="rounded-lg border border-red-500/20 bg-red-500/5 p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="destructive">{err.platform}</Badge>
                      <span className="text-muted-foreground text-xs">
                        {new Date(err.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-red-400">
                      {err.errorMessage ?? "Upload failed"}
                    </p>
                  </motion.div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
