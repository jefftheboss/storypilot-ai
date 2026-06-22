import { NextRequest } from "next/server";
import {
  apiSuccess,
  apiError,
  requireAuth,
  withRateLimit,
  parseBody,
  getPaginationParams,
} from "@/lib/api-utils";
import {
  createStoryPipeline,
  listStories,
  getStoryWithDetails,
  updateStory,
  approveStory,
  rejectStory,
  scheduleStory,
  startMediaGeneration,
  regenerateStoryComponent,
} from "@/services/content/story-pipeline";
import { z } from "zod";

const createStorySchema = z.object({
  category: z.enum([
    "HORROR", "MYSTERY", "TRUE_CRIME", "MOTIVATION", "BUSINESS",
    "HISTORICAL", "TECHNOLOGY", "RELATIONSHIPS", "INSPIRATIONAL",
    "LIFE_LESSONS", "AI_STORIES", "REDDIT_STYLE",
  ]),
  duration: z.enum(["THIRTY_SECONDS", "SIXTY_SECONDS", "NINETY_SECONDS", "THREE_MINUTES"]),
  trendKeyword: z.string().optional(),
  channelId: z.string().optional(),
  autoGenerateMedia: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const params = getPaginationParams(request.nextUrl.searchParams);
      const status = request.nextUrl.searchParams.get("status");
      const category = request.nextUrl.searchParams.get("category");

      const result = await listStories(user.id, {
        page: params.page,
        limit: params.limit,
        status: status as Parameters<typeof listStories>[1] extends { status?: infer S } ? S : never,
        category: category as Parameters<typeof listStories>[1] extends { category?: infer C } ? C : never,
      });

      return apiSuccess(result);
    } catch (error) {
      return apiError(error);
    }
  });
}

export async function POST(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const body = await parseBody(request, createStorySchema);
      const result = await createStoryPipeline(user.id, body);
      return apiSuccess(result, 201);
    } catch (error) {
      return apiError(error);
    }
  });
}
