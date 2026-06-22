import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAuth, withRateLimit } from "@/lib/api-utils";
import { getStoredTrends, discoverTrends, getTrendRecommendations } from "@/services/trends/trend-discovery";
import { addJob, QUEUE_NAMES } from "@/lib/queue";

export async function GET(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      await requireAuth();
      const limit = parseInt(request.nextUrl.searchParams.get("limit") || "20", 10);
      const category = request.nextUrl.searchParams.get("category");

      const trends = category
        ? await getTrendRecommendations(category as Parameters<typeof getTrendRecommendations>[0])
        : await getStoredTrends(limit);

      return apiSuccess(trends);
    } catch (error) {
      return apiError(error);
    }
  });
}

export async function POST(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const job = await addJob(QUEUE_NAMES.TREND_DISCOVERY, "discover", { userId: user.id });
      const trends = await discoverTrends();
      return apiSuccess({ jobId: job.id, trends });
    } catch (error) {
      return apiError(error);
    }
  });
}
