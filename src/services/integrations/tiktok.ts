import prisma from "@/lib/db";
import { logger } from "@/lib/logger";
import { getFile } from "@/lib/minio";

const TIKTOK_AUTH_URL = "https://www.tiktok.com/v2/auth/authorize";
const TIKTOK_TOKEN_URL = "https://open.tiktokapis.com/v2/oauth/token/";
const TIKTOK_UPLOAD_URL = "https://open.tiktokapis.com/v2/post/publish/video/init/";

export function getTikTokAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_key: process.env.TIKTOK_CLIENT_KEY || "",
    scope: "user.info.basic,video.upload,video.publish",
    response_type: "code",
    redirect_uri: process.env.TIKTOK_REDIRECT_URI || "",
    state,
  });
  return `${TIKTOK_AUTH_URL}?${params}`;
}

export async function handleTikTokCallback(code: string, userId: string) {
  const tokenResponse = await fetch(TIKTOK_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY || "",
      client_secret: process.env.TIKTOK_CLIENT_SECRET || "",
      code,
      grant_type: "authorization_code",
      redirect_uri: process.env.TIKTOK_REDIRECT_URI || "",
    }),
  });

  if (!tokenResponse.ok) {
    throw new Error("TikTok token exchange failed");
  }

  const tokens = await tokenResponse.json();

  const userResponse = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name,avatar_url,follower_count",
    {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    }
  );

  const userData = await userResponse.json();
  const user = userData.data?.user;

  if (!user) throw new Error("Failed to get TikTok user info");

  const existingChannels = await prisma.channel.count({ where: { userId } });

  return prisma.channel.upsert({
    where: {
      platform_externalId: {
        platform: "TIKTOK",
        externalId: user.open_id,
      },
    },
    create: {
      userId,
      platform: "TIKTOK",
      name: user.display_name || "TikTok Account",
      externalId: user.open_id,
      avatarUrl: user.avatar_url,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      followerCount: user.follower_count || 0,
      isPrimary: existingChannels === 0,
    },
    update: {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
      tokenExpiresAt: new Date(Date.now() + tokens.expires_in * 1000),
      followerCount: user.follower_count || 0,
      isConnected: true,
    },
  });
}

export interface TikTokUploadParams {
  channelId: string;
  videoStorageKey: string;
  title: string;
  description: string;
  privacyLevel?: "PUBLIC_TO_EVERYONE" | "MUTUAL_FOLLOW_FRIENDS" | "SELF_ONLY";
}

export async function uploadTikTokVideo(params: TikTokUploadParams) {
  const { channelId, videoStorageKey, title, description } = params;

  logger.info("Uploading TikTok video", { channelId, title });

  const channel = await prisma.channel.findUnique({ where: { id: channelId } });
  if (!channel?.accessToken) throw new Error("TikTok channel not connected");

  const videoBuffer = await getFile(videoStorageKey);

  // Step 1: Initialize upload
  const initResponse = await fetch(TIKTOK_UPLOAD_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${channel.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      post_info: {
        title: title.slice(0, 150),
        description: description.slice(0, 2200),
        privacy_level: params.privacyLevel || "PUBLIC_TO_EVERYONE",
        disable_duet: false,
        disable_comment: false,
        disable_stitch: false,
      },
      source_info: {
        source: "FILE_UPLOAD",
        video_size: videoBuffer.length,
        chunk_size: videoBuffer.length,
        total_chunk_count: 1,
      },
    }),
  });

  if (!initResponse.ok) {
    const error = await initResponse.text();
    throw new Error(`TikTok upload init failed: ${error}`);
  }

  const initData = await initResponse.json();
  const publishId = initData.data?.publish_id;
  const uploadUrl = initData.data?.upload_url;

  // Step 2: Upload video chunk
  if (uploadUrl) {
    await fetch(uploadUrl, {
      method: "PUT",
      headers: {
        "Content-Type": "video/mp4",
        "Content-Range": `bytes 0-${videoBuffer.length - 1}/${videoBuffer.length}`,
      },
      body: videoBuffer,
    });
  }

  await prisma.uploadLog.create({
    data: {
      channelId,
      platform: "TIKTOK",
      status: "SUCCESS",
      externalId: publishId,
      responseData: initData as object,
    },
  });

  return { publishId, status: "processing" };
}

export async function syncTikTokAnalytics(channelId: string) {
  const channel = await prisma.channel.findUnique({ where: { id: channelId } });
  if (!channel?.accessToken) return null;

  const response = await fetch(
    "https://open.tiktokapis.com/v2/user/info/?fields=follower_count,video_count",
    {
      headers: { Authorization: `Bearer ${channel.accessToken}` },
    }
  );

  if (!response.ok) return null;

  const data = await response.json();
  const user = data.data?.user;
  if (!user) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  await prisma.analyticsSnapshot.upsert({
    where: { channelId_date: { channelId, date: today } },
    create: {
      channelId,
      date: today,
      followers: user.follower_count || 0,
    },
    update: {
      followers: user.follower_count || 0,
    },
  });

  await prisma.channel.update({
    where: { id: channelId },
    data: { followerCount: user.follower_count || 0 },
  });

  return user;
}

export async function disconnectTikTok(channelId: string, userId: string) {
  return prisma.channel.update({
    where: { id: channelId, userId },
    data: { isConnected: false, accessToken: null, refreshToken: null },
  });
}
