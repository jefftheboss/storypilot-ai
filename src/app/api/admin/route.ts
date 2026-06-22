import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAdmin, withRateLimit } from "@/lib/api-utils";
import prisma from "@/lib/db";
import { getAllQueueStats } from "@/lib/queue";
import { checkOllamaHealth } from "@/services/ai/ollama";

export async function GET(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      await requireAdmin();
      const type = request.nextUrl.searchParams.get("type") || "overview";

      switch (type) {
        case "overview":
          const [userCount, storyCount, queueStats, ollamaHealth] = await Promise.all([
            prisma.user.count(),
            prisma.story.count(),
            getAllQueueStats(),
            checkOllamaHealth(),
          ]);
          return apiSuccess({
            users: userCount,
            stories: storyCount,
            queues: queueStats,
            services: { ollama: ollamaHealth },
          });

        case "users":
          const users = await prisma.user.findMany({
            select: {
              id: true, email: true, name: true, role: true, plan: true,
              isActive: true, createdAt: true, lastLoginAt: true,
              _count: { select: { stories: true, channels: true } },
            },
            orderBy: { createdAt: "desc" },
            take: 100,
          });
          return apiSuccess(users);

        case "logs":
          const logs = await prisma.auditLog.findMany({
            orderBy: { createdAt: "desc" },
            take: 100,
            include: { user: { select: { email: true, name: true } } },
          });
          return apiSuccess(logs);

        case "errors":
          const errors = await prisma.uploadLog.findMany({
            where: { status: "FAILED" },
            orderBy: { createdAt: "desc" },
            take: 50,
          });
          return apiSuccess(errors);

        default:
          throw new Error("Invalid admin type");
      }
    } catch (error) {
      return apiError(error);
    }
  });
}
