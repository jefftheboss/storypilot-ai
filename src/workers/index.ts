import { Job } from "bullmq";
import prisma from "@/lib/db";
import { createWorker, QUEUE_NAMES, JobData } from "@/lib/queue";
import { generateStory } from "@/services/ai/story-generator";
import { reviewStory, shouldAutoImprove } from "@/services/ai/content-director";
import { generateVoice } from "@/services/media/voice-generator";
import {
  generateThumbnailVariants,
  generateSceneImages,
} from "@/services/media/image-generator";
import {
  renderVideo,
  buildScenesFromImages,
  getTargetDuration,
  setRenderProgress,
} from "@/services/media/video-renderer";
import { discoverTrends } from "@/services/trends/trend-discovery";
import { uploadYouTubeShort } from "@/services/integrations/youtube";
import { uploadTikTokVideo } from "@/services/integrations/tiktok";
import { executeWorkflow } from "@/services/workflow/workflow-engine";
import {
  notifyStoryGenerated,
  notifyRenderCompleted,
  notifyReviewRequired,
  notifyUploadCompleted,
  notifyUploadFailed,
  createNotification,
} from "@/services/notifications/notification-service";
import { syncYouTubeAnalytics } from "@/services/integrations/youtube";
import { syncTikTokAnalytics } from "@/services/integrations/tiktok";
import { generateCaptions } from "@/services/ai/story-generator";
import { logger } from "@/lib/logger";
import {
  StoryCategory,
  StoryDuration,
  VoiceType,
  NotificationType,
} from "@prisma/client";

interface StoryJobData extends JobData {
  category: StoryCategory;
  duration: StoryDuration;
  trendKeyword?: string;
  channelId?: string;
}

interface RenderJobData extends JobData {
  storyId: string;
  videoId?: string;
  voiceType?: VoiceType;
}

interface PublishJobData extends JobData {
  storyId: string;
  channelId: string;
  scheduleId?: string;
  scheduledAt?: string;
}

// ==================== STORY GENERATION WORKER ====================
createWorker<StoryJobData>(
  QUEUE_NAMES.STORY_GENERATION,
  async (job: Job<StoryJobData>) => {
    const { userId, category, duration, trendKeyword } = job.data;

    const story = await prisma.story.create({
      data: {
        userId,
        title: "Generating...",
        hook: "",
        script: "",
        category,
        duration,
        status: "GENERATING",
        hashtags: [],
        platform: ["YOUTUBE", "TIKTOK"],
      },
    });

    await job.updateProgress(10);

    const generated = await generateStory(category, duration, trendKeyword);

    await prisma.story.update({
      where: { id: story.id },
      data: {
        title: generated.title,
        hook: generated.hook,
        script: generated.script,
        emotionalPeak: generated.emotionalPeak,
        ending: generated.ending,
        callToAction: generated.callToAction,
        description: generated.description,
        hashtags: generated.hashtags,
        thumbnailText: generated.thumbnailText,
        metadata: generated.metadata as object,
        status: "AI_REVIEW",
      },
    });

    await job.updateProgress(50);

    // Queue AI review
    const { addJob } = await import("@/lib/queue");
    await addJob(QUEUE_NAMES.AI_REVIEW, "review", {
      userId,
      storyId: story.id,
    });

    await notifyStoryGenerated(userId, story.id, generated.title);
    return { storyId: story.id };
  }
);

// ==================== AI REVIEW WORKER ====================
createWorker<JobData & { storyId: string }>(
  QUEUE_NAMES.AI_REVIEW,
  async (job) => {
    const { userId, storyId } = job.data;

    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story) throw new Error("Story not found");

    const review = await reviewStory({
      title: story.title,
      hook: story.hook,
      script: story.script,
      category: story.category,
      duration: story.duration,
    });

    await prisma.aiReview.create({
      data: {
        storyId,
        retentionScore: review.retentionScore,
        viralityScore: review.viralityScore,
        emotionalScore: review.emotionalScore,
        engagementScore: review.engagementScore,
        weakHooks: review.weakHooks,
        boringSections: review.boringSections,
        repetitiveContent: review.repetitiveContent,
        lowRetentionSegs: review.lowRetentionSegs,
        improvements: review.improvements as object,
        improvedScript: review.improvedScript,
        modelUsed: process.env.OLLAMA_MODEL || "llama3",
      },
    });

    const updateData: Record<string, unknown> = {
      retentionScore: review.retentionScore,
      viralityScore: review.viralityScore,
      emotionalScore: review.emotionalScore,
      engagementScore: review.engagementScore,
      status: "PENDING_REVIEW",
    };

    if (shouldAutoImprove(review) && review.improvedScript) {
      updateData.script = review.improvedScript;
    }

    await prisma.story.update({
      where: { id: storyId },
      data: updateData,
    });

    await notifyReviewRequired(userId, storyId, story.title);
    return { review };
  }
);

// ==================== THUMBNAIL WORKER ====================
createWorker<JobData & { storyId: string }>(
  QUEUE_NAMES.THUMBNAIL,
  async (job) => {
    const { storyId } = job.data;
    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story) throw new Error("Story not found");

    const variants = await generateThumbnailVariants(
      story.title,
      story.thumbnailText || story.title,
      story.category,
      storyId
    );

    for (let i = 0; i < variants.length; i++) {
      await prisma.thumbnail.create({
        data: {
          storyId,
          url: variants[i].url,
          storageKey: variants[i].storageKey,
          text: story.thumbnailText,
          variant: i + 1,
          isSelected: i === 0,
        },
      });
    }

    return { thumbnails: variants.length };
  }
);

// ==================== VOICE WORKER ====================
createWorker<JobData & { storyId: string; voiceType?: VoiceType }>(
  QUEUE_NAMES.VOICE,
  async (job) => {
    const { storyId, voiceType = "STORYTELLING" } = job.data;
    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (!story) throw new Error("Story not found");

    const result = await generateVoice(story.script, voiceType, storyId);

    await prisma.asset.create({
      data: {
        storyId,
        type: "AUDIO",
        url: result.audioUrl,
        storageKey: result.storageKey,
        fileName: `voice-${storyId}.wav`,
        mimeType: "audio/wav",
      },
    });

    return result;
  }
);

// ==================== VIDEO RENDER WORKER ====================
createWorker<RenderJobData>(
  QUEUE_NAMES.VIDEO_RENDER,
  async (job) => {
    const { storyId, voiceType = "STORYTELLING" } = job.data;

    const story = await prisma.story.findUnique({
      where: { id: storyId },
      include: { assets: { where: { type: "AUDIO" } } },
    });
    if (!story) throw new Error("Story not found");

    const video = await prisma.video.create({
      data: {
        storyId,
        url: "",
        storageKey: "",
        duration: getTargetDuration(story.duration),
        voiceType,
        renderStatus: "PROCESSING",
        renderProgress: 0,
      },
    });

    await setRenderProgress(video.id, 10);

    // Generate scene images if not exist
    const sceneCount = 5;
    const images = await generateSceneImages(
      story.script,
      story.category,
      sceneCount,
      storyId
    );

    await setRenderProgress(video.id, 30);

    // Generate voice if not exist
    let audioUrl = story.assets[0]?.url;
    if (!audioUrl) {
      const voiceResult = await generateVoice(story.script, voiceType, storyId);
      audioUrl = voiceResult.audioUrl;
    }

    await setRenderProgress(video.id, 50);

    // Generate captions
    const captions = await generateCaptions(
      story.script,
      getTargetDuration(story.duration)
    );

    for (const cap of captions) {
      await prisma.caption.create({
        data: { storyId, text: cap.text, startTime: cap.startTime, endTime: cap.endTime },
      });
    }

    await setRenderProgress(video.id, 60);

    const scenes = buildScenesFromImages(images, getTargetDuration(story.duration));

    const result = await renderVideo({
      storyId,
      videoId: video.id,
      scenes,
      audioUrl,
      captions,
      voiceType,
      duration: story.duration,
    });

    await setRenderProgress(video.id, 100);

    await prisma.video.update({
      where: { id: video.id },
      data: {
        url: result.url,
        storageKey: result.storageKey,
        duration: result.duration,
        fileSize: BigInt(result.fileSize),
        renderStatus: "COMPLETED",
        renderProgress: 100,
        scenes: result.scenes as object[],
      },
    });

    const storyUser = await prisma.story.findUnique({
      where: { id: storyId },
      select: { userId: true, title: true },
    });

    if (storyUser) {
      await notifyRenderCompleted(storyUser.userId, storyId, storyUser.title);
    }

    return { videoId: video.id, url: result.url };
  }
);

// ==================== TREND DISCOVERY WORKER ====================
createWorker<JobData>(
  QUEUE_NAMES.TREND_DISCOVERY,
  async () => {
    const trends = await discoverTrends();
    const { triggerTrendWorkflows } = await import("@/services/workflow/workflow-engine");

    for (const trend of trends.filter((t) => t.score > 80)) {
      await triggerTrendWorkflows(trend);
    }

    return { count: trends.length };
  }
);

// ==================== PUBLISH WORKER ====================
createWorker<PublishJobData>(
  QUEUE_NAMES.PUBLISH,
  async (job) => {
    const { storyId, channelId, scheduleId } = job.data;

    const story = await prisma.story.findUnique({
      where: { id: storyId },
      include: {
        videos: { where: { renderStatus: "COMPLETED" }, take: 1 },
        thumbnails: { where: { isSelected: true }, take: 1 },
      },
    });

    if (!story) throw new Error("Story not found");
    if (story.status !== "APPROVED" && story.status !== "SCHEDULED") {
      throw new Error("Story must be approved before publishing");
    }

    const video = story.videos[0];
    if (!video) throw new Error("No rendered video found");

    const channel = await prisma.channel.findUnique({ where: { id: channelId } });
    if (!channel) throw new Error("Channel not found");

    await prisma.story.update({
      where: { id: storyId },
      data: { status: "PUBLISHING" },
    });

    try {
      let result;
      if (channel.platform === "YOUTUBE") {
        result = await uploadYouTubeShort({
          channelId,
          videoStorageKey: video.storageKey,
          title: story.title,
          description: story.description || "",
          tags: story.hashtags,
          thumbnailStorageKey: story.thumbnails[0]?.storageKey,
        });
      } else {
        result = await uploadTikTokVideo({
          channelId,
          videoStorageKey: video.storageKey,
          title: story.title,
          description: `${story.description}\n\n${story.hashtags.map((h) => `#${h}`).join(" ")}`,
        });
      }

      await prisma.story.update({
        where: { id: storyId },
        data: { status: "PUBLISHED" },
      });

      if (scheduleId) {
        await prisma.schedule.update({
          where: { id: scheduleId },
          data: { status: "PUBLISHED", publishedAt: new Date() },
        });
      }

      await notifyUploadCompleted(
        story.userId,
        channel.platform,
        result.url || undefined
      );

      return result;
    } catch (error) {
      await prisma.story.update({
        where: { id: storyId },
        data: { status: "FAILED" },
      });

      await notifyUploadFailed(
        story.userId,
        channel.platform,
        error instanceof Error ? error.message : "Unknown error"
      );

      throw error;
    }
  }
);

// ==================== ANALYTICS SYNC WORKER ====================
createWorker<JobData & { channelId: string }>(
  QUEUE_NAMES.ANALYTICS_SYNC,
  async (job) => {
    const { channelId } = job.data;
    const channel = await prisma.channel.findUnique({ where: { id: channelId } });
    if (!channel) throw new Error("Channel not found");

    if (channel.platform === "YOUTUBE") {
      return syncYouTubeAnalytics(channelId);
    }
    return syncTikTokAnalytics(channelId);
  }
);

// ==================== WORKFLOW WORKER ====================
createWorker<JobData & { workflowId: string }>(
  QUEUE_NAMES.WORKFLOW,
  async (job) => {
    const { workflowId, ...triggerData } = job.data;
    return executeWorkflow(workflowId, triggerData);
  }
);

// ==================== NOTIFICATION WORKER ====================
createWorker<
  JobData & {
    type?: NotificationType;
    title?: string;
    message?: string;
    storyId?: string;
  }
>(QUEUE_NAMES.NOTIFICATION, async (job) => {
  const { userId, type, title, message, storyId } = job.data;

  if (job.name === "review-required" && storyId) {
    const story = await prisma.story.findUnique({ where: { id: storyId } });
    if (story) {
      return notifyReviewRequired(userId, storyId, story.title);
    }
  }

  if (type && title && message) {
    return createNotification(userId, type, title, message, { storyId });
  }

  return null;
});

logger.info("All workers started");

// Keep process alive
process.on("SIGTERM", () => {
  logger.info("Workers shutting down...");
  process.exit(0);
});
