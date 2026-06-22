import prisma from "@/lib/db";
import { addJob, QUEUE_NAMES } from "@/lib/queue";
import {
  StoryCategory,
  StoryDuration,
  StoryStatus,
  VoiceType,
} from "@prisma/client";
import { ApiError } from "@/lib/api-utils";

export async function createStoryPipeline(
  userId: string,
  params: {
    category: StoryCategory;
    duration: StoryDuration;
    trendKeyword?: string;
    channelId?: string;
    autoGenerateMedia?: boolean;
  }
) {
  const job = await addJob(QUEUE_NAMES.STORY_GENERATION, "generate", {
    userId,
    category: params.category,
    duration: params.duration,
    trendKeyword: params.trendKeyword,
    channelId: params.channelId,
  });

  return { jobId: job.id, status: "queued" };
}

export async function approveStory(
  storyId: string,
  userId: string
) {
  const story = await prisma.story.findFirst({
    where: { id: storyId, userId },
  });

  if (!story) throw new ApiError("Story not found", 404);
  if (story.status !== "PENDING_REVIEW" && story.status !== "DRAFT") {
    throw new ApiError("Story cannot be approved in current status", 400);
  }

  return prisma.story.update({
    where: { id: storyId },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      approvedBy: userId,
    },
  });
}

export async function rejectStory(
  storyId: string,
  userId: string,
  reason: string
) {
  const story = await prisma.story.findFirst({
    where: { id: storyId, userId },
  });

  if (!story) throw new ApiError("Story not found", 404);

  return prisma.story.update({
    where: { id: storyId },
    data: {
      status: "REJECTED",
      rejectedAt: new Date(),
      rejectionReason: reason,
    },
  });
}

export async function scheduleStory(
  storyId: string,
  userId: string,
  params: {
    channelId: string;
    scheduledAt: Date;
    videoId?: string;
  }
) {
  const story = await prisma.story.findFirst({
    where: { id: storyId, userId, status: "APPROVED" },
  });

  if (!story) throw new ApiError("Approved story not found", 404);

  const channel = await prisma.channel.findFirst({
    where: { id: params.channelId, userId },
  });

  if (!channel) throw new ApiError("Channel not found", 404);

  const schedule = await prisma.schedule.create({
    data: {
      userId,
      storyId,
      channelId: params.channelId,
      videoId: params.videoId,
      scheduledAt: params.scheduledAt,
      platform: channel.platform,
      status: "PENDING",
    },
  });

  await prisma.story.update({
    where: { id: storyId },
    data: { status: "SCHEDULED" },
  });

  const delay = params.scheduledAt.getTime() - Date.now();
  await addJob(
    QUEUE_NAMES.PUBLISH,
    "publish",
    {
      userId,
      storyId,
      channelId: params.channelId,
      scheduleId: schedule.id,
    },
    { delay: Math.max(0, delay) }
  );

  return schedule;
}

export async function startMediaGeneration(
  storyId: string,
  userId: string,
  voiceType: VoiceType = "STORYTELLING"
) {
  const story = await prisma.story.findFirst({
    where: { id: storyId, userId },
  });

  if (!story) throw new ApiError("Story not found", 404);

  await Promise.all([
    addJob(QUEUE_NAMES.THUMBNAIL, "generate", { userId, storyId }),
    addJob(QUEUE_NAMES.VOICE, "generate", { userId, storyId, voiceType }),
    addJob(QUEUE_NAMES.VIDEO_RENDER, "render", { userId, storyId, voiceType }),
  ]);

  return { status: "media_generation_started" };
}

export async function regenerateStoryComponent(
  storyId: string,
  userId: string,
  component: "hook" | "script" | "thumbnail" | "voice" | "video"
) {
  const story = await prisma.story.findFirst({
    where: { id: storyId, userId },
  });

  if (!story) throw new ApiError("Story not found", 404);

  switch (component) {
    case "hook":
    case "script":
      await addJob(QUEUE_NAMES.STORY_GENERATION, "regenerate", {
        userId,
        storyId,
        category: story.category,
        duration: story.duration,
      });
      break;
    case "thumbnail":
      await addJob(QUEUE_NAMES.THUMBNAIL, "generate", { userId, storyId });
      break;
    case "voice":
      await addJob(QUEUE_NAMES.VOICE, "generate", { userId, storyId });
      break;
    case "video":
      await addJob(QUEUE_NAMES.VIDEO_RENDER, "render", { userId, storyId });
      break;
  }

  return { status: "regeneration_queued", component };
}

export async function getStoryWithDetails(storyId: string, userId: string) {
  const story = await prisma.story.findFirst({
    where: { id: storyId, userId },
    include: {
      videos: { orderBy: { createdAt: "desc" } },
      thumbnails: { orderBy: { variant: "asc" } },
      captions: { orderBy: { startTime: "asc" } },
      aiReviews: { orderBy: { createdAt: "desc" }, take: 1 },
      assets: true,
      versions: { orderBy: { version: "desc" }, take: 5 },
      channel: true,
      trend: true,
    },
  });

  if (!story) throw new ApiError("Story not found", 404);
  return story;
}

export async function updateStory(
  storyId: string,
  userId: string,
  data: Partial<{
    title: string;
    hook: string;
    script: string;
    description: string;
    hashtags: string[];
    thumbnailText: string;
    callToAction: string;
  }>
) {
  const story = await prisma.story.findFirst({
    where: { id: storyId, userId },
  });

  if (!story) throw new ApiError("Story not found", 404);

  const latestVersion = await prisma.storyVersion.count({
    where: { storyId },
  });

  await prisma.storyVersion.create({
    data: {
      storyId,
      version: latestVersion + 1,
      title: story.title,
      hook: story.hook,
      script: story.script,
      createdBy: userId,
      changes: data as object,
    },
  });

  return prisma.story.update({
    where: { id: storyId },
    data: { ...data, status: "PENDING_REVIEW" },
  });
}

export async function listStories(
  userId: string,
  filters?: {
    status?: StoryStatus;
    category?: StoryCategory;
    page?: number;
    limit?: number;
  }
) {
  const page = filters?.page || 1;
  const limit = filters?.limit || 20;
  const skip = (page - 1) * limit;

  const where = {
    userId,
    ...(filters?.status && { status: filters.status }),
    ...(filters?.category && { category: filters.category }),
  };

  const [stories, total] = await Promise.all([
    prisma.story.findMany({
      where,
      include: {
        videos: { take: 1, orderBy: { createdAt: "desc" } },
        thumbnails: { where: { isSelected: true }, take: 1 },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
    }),
    prisma.story.count({ where }),
  ]);

  return { stories, total, page, limit, totalPages: Math.ceil(total / limit) };
}
