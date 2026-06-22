import { google } from "googleapis";
import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { getFile } from "@/lib/minio";

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.YOUTUBE_REDIRECT_URI
);

export function getYouTubeAuthUrl(state: string): string {
  return oauth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: [
      "https://www.googleapis.com/auth/youtube.upload",
      "https://www.googleapis.com/auth/youtube.readonly",
      "https://www.googleapis.com/auth/youtube.force-ssl",
    ],
    state,
  });
}

export async function handleYouTubeCallback(code: string, userId: string) {
  const { tokens } = await oauth2Client.getToken(code);
  oauth2Client.setCredentials(tokens);

  const youtube = google.youtube({ version: "v3", auth: oauth2Client });
  const channelResponse = await youtube.channels.list({
    part: ["snippet", "statistics"],
    mine: true,
  });

  const channel = channelResponse.data.items?.[0];
  if (!channel) throw new Error("No YouTube channel found");

  const existingChannels = await prisma.channel.count({ where: { userId } });

  return prisma.channel.upsert({
    where: {
      platform_externalId: {
        platform: "YOUTUBE",
        externalId: channel.id!,
      },
    },
    create: {
      userId,
      platform: "YOUTUBE",
      name: channel.snippet?.title || "YouTube Channel",
      externalId: channel.id!,
      handle: channel.snippet?.customUrl,
      avatarUrl: channel.snippet?.thumbnails?.default?.url,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiresAt: tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : null,
      subscriberCount: parseInt(channel.statistics?.subscriberCount || "0", 10),
      isPrimary: existingChannels === 0,
    },
    update: {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || undefined,
      tokenExpiresAt: tokens.expiry_date
        ? new Date(tokens.expiry_date)
        : null,
      subscriberCount: parseInt(channel.statistics?.subscriberCount || "0", 10),
      isConnected: true,
    },
  });
}

async function getAuthenticatedClient(channelId: string) {
  const channel = await prisma.channel.findUnique({ where: { id: channelId } });
  if (!channel?.accessToken) throw new Error("Channel not connected");

  oauth2Client.setCredentials({
    access_token: channel.accessToken,
    refresh_token: channel.refreshToken,
  });

  if (
    channel.tokenExpiresAt &&
    channel.tokenExpiresAt < new Date() &&
    channel.refreshToken
  ) {
    const { credentials } = await oauth2Client.refreshAccessToken();
    await prisma.channel.update({
      where: { id: channelId },
      data: {
        accessToken: credentials.access_token,
        tokenExpiresAt: credentials.expiry_date
          ? new Date(credentials.expiry_date)
          : null,
      },
    });
    oauth2Client.setCredentials(credentials);
  }

  return google.youtube({ version: "v3", auth: oauth2Client });
}

export interface YouTubeUploadParams {
  channelId: string;
  videoStorageKey: string;
  title: string;
  description: string;
  tags: string[];
  thumbnailStorageKey?: string;
  scheduledAt?: Date;
  privacyStatus?: "public" | "private" | "unlisted";
}

export async function uploadYouTubeShort(params: YouTubeUploadParams) {
  const { channelId, videoStorageKey, title, description, tags, scheduledAt } =
    params;

  logger.info("Uploading YouTube Short", { channelId, title });

  const youtube = await getAuthenticatedClient(channelId);
  const videoBuffer = await getFile(videoStorageKey);

  const privacyStatus = scheduledAt ? "private" : params.privacyStatus || "public";

  const uploadResponse = await youtube.videos.insert({
    part: ["snippet", "status"],
    requestBody: {
      snippet: {
        title: title.slice(0, 100),
        description: `${description}\n\n#Shorts`,
        tags: tags.slice(0, 30),
        categoryId: "22",
      },
      status: {
        privacyStatus,
        selfDeclaredMadeForKids: false,
        ...(scheduledAt && {
          publishAt: scheduledAt.toISOString(),
        }),
      },
    },
    media: {
      body: require("stream").Readable.from(videoBuffer),
    },
  });

  const videoId = uploadResponse.data.id;

  if (params.thumbnailStorageKey && videoId) {
    try {
      const thumbBuffer = await getFile(params.thumbnailStorageKey);
      await youtube.thumbnails.set({
        videoId,
        media: { body: require("stream").Readable.from(thumbBuffer) },
      });
    } catch (error) {
      logger.warn("Thumbnail upload failed", { error });
    }
  }

  await prisma.uploadLog.create({
    data: {
      channelId,
      platform: "YOUTUBE",
      status: "SUCCESS",
      externalId: videoId,
      externalUrl: `https://youtube.com/shorts/${videoId}`,
      responseData: uploadResponse.data as object,
    },
  });

  return {
    videoId,
    url: `https://youtube.com/shorts/${videoId}`,
  };
}

export async function syncYouTubeAnalytics(channelId: string) {
  const youtube = await getAuthenticatedClient(channelId);
  const channel = await prisma.channel.findUnique({ where: { id: channelId } });

  const endDate = new Date();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 30);

  const analyticsResponse = await youtube.channels.list({
    part: ["statistics"],
    id: [channel!.externalId],
  });

  const stats = analyticsResponse.data.items?.[0]?.statistics;
  if (!stats) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  await prisma.analyticsSnapshot.upsert({
    where: {
      channelId_date: { channelId, date: today },
    },
    create: {
      channelId,
      date: today,
      views: BigInt(stats.viewCount || 0),
      subscribers: parseInt(stats.subscriberCount || "0", 10),
      shortsViews: BigInt(stats.viewCount || 0),
    },
    update: {
      views: BigInt(stats.viewCount || 0),
      subscribers: parseInt(stats.subscriberCount || "0", 10),
    },
  });

  await prisma.channel.update({
    where: { id: channelId },
    data: {
      subscriberCount: parseInt(stats.subscriberCount || "0", 10),
    },
  });

  return stats;
}

export async function disconnectYouTube(channelId: string, userId: string) {
  return prisma.channel.update({
    where: { id: channelId, userId },
    data: { isConnected: false, accessToken: null, refreshToken: null },
  });
}
