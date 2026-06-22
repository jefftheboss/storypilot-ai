import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAuth, withRateLimit, parseBody } from "@/lib/api-utils";
import {
  getStoryWithDetails,
  updateStory,
  approveStory,
  rejectStory,
  scheduleStory,
  startMediaGeneration,
  regenerateStoryComponent,
} from "@/services/content/story-pipeline";
import { z } from "zod";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const { id } = await params;
      const story = await getStoryWithDetails(id, user.id);
      return apiSuccess(story);
    } catch (error) {
      return apiError(error);
    }
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const { id } = await params;
      const body = await request.json();
      const story = await updateStory(id, user.id, body);
      return apiSuccess(story);
    } catch (error) {
      return apiError(error);
    }
  });
}

const actionSchema = z.object({
  action: z.enum([
    "approve", "reject", "schedule", "generate_media", "regenerate",
  ]),
  reason: z.string().optional(),
  channelId: z.string().optional(),
  scheduledAt: z.string().optional(),
  voiceType: z.enum(["MALE", "FEMALE", "DOCUMENTARY", "STORYTELLING", "MOTIVATIONAL"]).optional(),
  component: z.enum(["hook", "script", "thumbnail", "voice", "video"]).optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const { id } = await params;
      const body = await parseBody(request, actionSchema);

      switch (body.action) {
        case "approve":
          return apiSuccess(await approveStory(id, user.id));
        case "reject":
          return apiSuccess(await rejectStory(id, user.id, body.reason || "Rejected"));
        case "schedule":
          if (!body.channelId || !body.scheduledAt) {
            throw new Error("channelId and scheduledAt required");
          }
          return apiSuccess(
            await scheduleStory(id, user.id, {
              channelId: body.channelId,
              scheduledAt: new Date(body.scheduledAt),
            })
          );
        case "generate_media":
          return apiSuccess(await startMediaGeneration(id, user.id, body.voiceType));
        case "regenerate":
          if (!body.component) throw new Error("component required");
          return apiSuccess(await regenerateStoryComponent(id, user.id, body.component));
        default:
          throw new Error("Invalid action");
      }
    } catch (error) {
      return apiError(error);
    }
  });
}
