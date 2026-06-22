import { NextRequest } from "next/server";
import { apiSuccess, apiError, requireAuth, withRateLimit } from "@/lib/api-utils";
import prisma from "@/lib/db";
import { getYouTubeAuthUrl, handleYouTubeCallback } from "@/services/integrations/youtube";
import { getTikTokAuthUrl, handleTikTokCallback } from "@/services/integrations/tiktok";

export async function GET(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const platform = request.nextUrl.searchParams.get("platform");

      if (platform === "youtube") {
        const url = getYouTubeAuthUrl(user.id);
        return apiSuccess({ authUrl: url });
      }

      if (platform === "tiktok") {
        const url = getTikTokAuthUrl(user.id);
        return apiSuccess({ authUrl: url });
      }

      const channels = await prisma.channel.findMany({
        where: { userId: user.id },
        orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
      });

      return apiSuccess(channels);
    } catch (error) {
      return apiError(error);
    }
  });
}

export async function DELETE(request: NextRequest) {
  return withRateLimit(request, async () => {
    try {
      const user = await requireAuth();
      const channelId = request.nextUrl.searchParams.get("channelId");
      if (!channelId) throw new Error("channelId required");

      await prisma.channel.update({
        where: { id: channelId, userId: user.id },
        data: { isConnected: false, accessToken: null, refreshToken: null },
      });

      return apiSuccess({ disconnected: true });
    } catch (error) {
      return apiError(error);
    }
  });
}
