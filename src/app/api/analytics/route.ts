import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAuth, withRateLimit } from "@/lib/api-utils";
import {
  getDashboardStats,
  getAnalyticsChart,
  getMonetizationProgress,
  getContentPerformance,
  getOptimizationInsights,
} from "@/services/analytics/analytics-service";
import prisma from "@/lib/db";

export async function GET(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const type = request.nextUrl.searchParams.get("type") || "dashboard";
      const channelId = request.nextUrl.searchParams.get("channelId");
      const period = (request.nextUrl.searchParams.get("period") || "weekly") as
        | "daily" | "weekly" | "monthly" | "yearly";

      switch (type) {
        case "dashboard":
          return apiSuccess(await getDashboardStats(user.id));
        case "chart":
          if (!channelId) throw new Error("channelId required");
          return apiSuccess(await getAnalyticsChart(channelId, period));
        case "monetization":
          if (!channelId) throw new Error("channelId required");
          return apiSuccess(await getMonetizationProgress(channelId));
        case "performance":
          return apiSuccess(await getContentPerformance(user.id));
        case "insights":
          return apiSuccess(await getOptimizationInsights(user.id));
        case "channels":
          const channels = await prisma.channel.findMany({
            where: { userId: user.id },
            orderBy: { isPrimary: "desc" },
          });
          return apiSuccess(channels);
        default:
          throw new Error("Invalid analytics type");
      }
    } catch (error) {
      return apiError(error);
    }
  });
}
