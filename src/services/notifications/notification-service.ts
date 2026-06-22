import prisma from "@/lib/db";
import { NotificationType } from "@prisma/client";
import { logger } from "@/lib/logger";

export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  data?: Record<string, unknown>
) {
  const notification = await prisma.notification.create({
    data: {
      userId,
      type,
      title,
      message,
      data: data as object,
    },
  });

  logger.info("Notification created", { userId, type, title });
  return notification;
}

export async function getNotifications(userId: string, unreadOnly = false) {
  return prisma.notification.findMany({
    where: { userId, ...(unreadOnly && { isRead: false }) },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function markAsRead(notificationId: string, userId: string) {
  return prisma.notification.update({
    where: { id: notificationId, userId },
    data: { isRead: true, readAt: new Date() },
  });
}

export async function markAllAsRead(userId: string) {
  return prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
}

export async function getUnreadCount(userId: string): Promise<number> {
  return prisma.notification.count({
    where: { userId, isRead: false },
  });
}

export async function notifyRenderCompleted(
  userId: string,
  storyId: string,
  storyTitle: string
) {
  return createNotification(
    userId,
    "RENDER_COMPLETED",
    "Video Render Complete",
    `"${storyTitle}" is ready for review`,
    { storyId }
  );
}

export async function notifyStoryGenerated(
  userId: string,
  storyId: string,
  storyTitle: string
) {
  return createNotification(
    userId,
    "STORY_GENERATED",
    "Story Generated",
    `"${storyTitle}" has been generated and is awaiting AI review`,
    { storyId }
  );
}

export async function notifyReviewRequired(
  userId: string,
  storyId: string,
  storyTitle: string
) {
  return createNotification(
    userId,
    "REVIEW_REQUIRED",
    "Review Required",
    `"${storyTitle}" is ready for your review before publishing`,
    { storyId }
  );
}

export async function notifyUploadCompleted(
  userId: string,
  platform: string,
  externalUrl?: string
) {
  return createNotification(
    userId,
    "UPLOAD_COMPLETED",
    "Upload Successful",
    `Your content was published to ${platform}`,
    { platform, externalUrl }
  );
}

export async function notifyUploadFailed(
  userId: string,
  platform: string,
  error: string
) {
  return createNotification(
    userId,
    "UPLOAD_FAILED",
    "Upload Failed",
    `Failed to publish to ${platform}: ${error}`,
    { platform, error }
  );
}

export async function notifyMonetizationMilestone(
  userId: string,
  milestone: string,
  channelName: string
) {
  return createNotification(
    userId,
    "MONETIZATION_MILESTONE",
    "Monetization Milestone!",
    `${channelName} reached: ${milestone}`,
    { milestone, channelName }
  );
}

export async function checkMonetizationMilestones(channelId: string) {
  const progress = await prisma.monetizationProgress.findUnique({
    where: { channelId },
    include: { channel: { include: { user: true } } },
  });

  if (!progress) return;

  const milestones = [
    {
      name: "1,000 Subscribers",
      current: progress.subscriberCount,
      target: 1000,
      field: "subscriberCount" as const,
    },
    {
      name: "4,000 Watch Hours",
      current: progress.watchHours,
      target: 4000,
      field: "watchHours" as const,
    },
    {
      name: "10,000 Followers",
      current: progress.followerCount,
      target: 10000,
      field: "followerCount" as const,
    },
  ];

  const storedMilestones = (progress.milestones as Array<{ name: string; completed: boolean }>) || [];

  for (const milestone of milestones) {
    const wasCompleted = storedMilestones.find(
      (m) => m.name === milestone.name
    )?.completed;

    if (milestone.current >= milestone.target && !wasCompleted) {
      await notifyMonetizationMilestone(
        progress.channel.userId,
        milestone.name,
        progress.channel.name
      );
    }
  }

  const updatedMilestones = milestones.map((m) => ({
    name: m.name,
    target: m.target,
    current: m.current,
    completed: m.current >= m.target,
  }));

  await prisma.monetizationProgress.update({
    where: { channelId },
    data: { milestones: updatedMilestones as object[] },
  });
}
