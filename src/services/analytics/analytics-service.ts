import prisma from "@/lib/db";
import { Platform } from "@prisma/client";
import { AnalyticsDataPoint, DashboardStats, MonetizationData } from "@/types";

export async function getDashboardStats(userId: string): Promise<DashboardStats> {
  const [
    totalStories,
    pendingReview,
    scheduled,
    published,
    analytics,
    avgScores,
  ] = await Promise.all([
    prisma.story.count({ where: { userId } }),
    prisma.story.count({
      where: { userId, status: "PENDING_REVIEW" },
    }),
    prisma.schedule.count({
      where: { story: { userId }, status: "PENDING" },
    }),
    prisma.story.count({
      where: { userId, status: "PUBLISHED" },
    }),
    prisma.analyticsSnapshot.findMany({
      where: { channel: { userId } },
      orderBy: { date: "desc" },
      take: 30,
    }),
    prisma.story.aggregate({
      where: { userId, viralityScore: { not: null } },
      _avg: { viralityScore: true },
    }),
  ]);

  const totalViews = analytics.reduce((sum, a) => sum + Number(a.views), 0);
  const totalSubscribers = analytics.reduce(
    (max, a) => Math.max(max, a.subscribers),
    0
  );
  const avgEngagement =
    analytics.length > 0
      ? analytics.reduce((sum, a) => sum + a.engagementRate, 0) / analytics.length
      : 0;

  return {
    totalStories,
    pendingReview,
    scheduled,
    published,
    totalViews,
    totalSubscribers,
    engagementRate: avgEngagement,
    avgViralityScore: avgScores._avg.viralityScore || 0,
  };
}

export async function getAnalyticsChart(
  channelId: string,
  period: "daily" | "weekly" | "monthly" | "yearly"
): Promise<AnalyticsDataPoint[]> {
  const daysMap = { daily: 7, weekly: 30, monthly: 90, yearly: 365 };
  const days = daysMap[period];
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const snapshots = await prisma.analyticsSnapshot.findMany({
    where: { channelId, date: { gte: startDate } },
    orderBy: { date: "asc" },
  });

  return snapshots.map((s) => ({
    date: s.date.toISOString().split("T")[0],
    views: Number(s.views),
    watchTime: Number(s.watchTimeMinutes),
    subscribers: s.subscribers,
    engagement: s.engagementRate,
    revenue: s.estimatedRevenue,
  }));
}

export async function getMonetizationProgress(
  channelId: string
): Promise<MonetizationData | null> {
  let progress = await prisma.monetizationProgress.findUnique({
    where: { channelId },
    include: { channel: true },
  });

  if (!progress) {
    const channel = await prisma.channel.findUnique({ where: { id: channelId } });
    if (!channel) return null;

    progress = await prisma.monetizationProgress.create({
      data: {
        channelId,
        platform: channel.platform,
        subscriberCount: channel.subscriberCount,
        followerCount: channel.followerCount,
      },
      include: { channel: true },
    });
  }

  const milestones = [
    {
      name: "1,000 Subscribers",
      target: progress.subscriberTarget,
      current: progress.subscriberCount,
      completed: progress.subscriberCount >= progress.subscriberTarget,
    },
    {
      name: "4,000 Watch Hours",
      target: progress.watchHoursTarget,
      current: progress.watchHours,
      completed: progress.watchHours >= progress.watchHoursTarget,
    },
    {
      name: "10,000 Followers",
      target: progress.followerTarget,
      current: progress.followerCount,
      completed: progress.followerCount >= progress.followerTarget,
    },
  ];

  const forecastDate = calculateForecastDate(progress);

  return {
    platform: progress.platform,
    subscriberCount: progress.subscriberCount,
    subscriberTarget: progress.subscriberTarget,
    watchHours: progress.watchHours,
    watchHoursTarget: progress.watchHoursTarget,
    followerCount: progress.followerCount,
    followerTarget: progress.followerTarget,
    isMonetized: progress.isMonetized,
    forecastDate,
    milestones,
  };
}

function calculateForecastDate(progress: {
  subscriberCount: number;
  subscriberTarget: number;
  watchHours: number;
  watchHoursTarget: number;
  platform: Platform;
}): Date | undefined {
  const now = new Date();
  const daysInMonth = 30;

  if (progress.platform === "YOUTUBE") {
    const subProgress = progress.subscriberCount / progress.subscriberTarget;
    const watchProgress = progress.watchHours / progress.watchHoursTarget;
    const slowestProgress = Math.min(subProgress, watchProgress);

    if (slowestProgress >= 1) return undefined;
    if (slowestProgress <= 0) return undefined;

    const monthsRemaining = (1 - slowestProgress) / (slowestProgress / 1);
    const forecast = new Date(now);
    forecast.setDate(forecast.getDate() + Math.ceil(monthsRemaining * daysInMonth));
    return forecast;
  }

  const followerProgress = progress.followerCount / progress.followerTarget;
  if (followerProgress >= 1 || followerProgress <= 0) return undefined;

  const monthsRemaining = (1 - followerProgress) / (followerProgress / 1);
  const forecast = new Date(now);
  forecast.setDate(forecast.getDate() + Math.ceil(monthsRemaining * daysInMonth));
  return forecast;
}

export async function recordAnalyticsSnapshot(
  channelId: string,
  data: Partial<{
    views: number;
    watchTimeMinutes: number;
    subscribers: number;
    followers: number;
    likes: number;
    comments: number;
    shares: number;
    engagementRate: number;
    ctr: number;
    avgRetention: number;
    estimatedRevenue: number;
    shortsViews: number;
  }>
) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return prisma.analyticsSnapshot.upsert({
    where: { channelId_date: { channelId, date: today } },
    create: { channelId, date: today, ...data },
    update: data,
  });
}

export async function getContentPerformance(userId: string) {
  return prisma.story.findMany({
    where: { userId, status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      category: true,
      retentionScore: true,
      viralityScore: true,
      emotionalScore: true,
      engagementScore: true,
      createdAt: true,
      approvedAt: true,
    },
    orderBy: { viralityScore: "desc" },
    take: 20,
  });
}

export async function getOptimizationInsights(userId: string) {
  const topStories = await prisma.story.findMany({
    where: {
      userId,
      viralityScore: { gte: 70 },
      status: "PUBLISHED",
    },
    select: {
      category: true,
      duration: true,
      viralityScore: true,
      retentionScore: true,
    },
  });

  const categoryScores: Record<string, number[]> = {};
  const durationScores: Record<string, number[]> = {};

  for (const story of topStories) {
    if (!categoryScores[story.category]) categoryScores[story.category] = [];
    categoryScores[story.category].push(story.viralityScore || 0);

    if (!durationScores[story.duration]) durationScores[story.duration] = [];
    durationScores[story.duration].push(story.viralityScore || 0);
  }

  const bestCategory = Object.entries(categoryScores)
    .map(([cat, scores]) => ({
      category: cat,
      avgScore: scores.reduce((a, b) => a + b, 0) / scores.length,
    }))
    .sort((a, b) => b.avgScore - a.avgScore)[0];

  const bestDuration = Object.entries(durationScores)
    .map(([dur, scores]) => ({
      duration: dur,
      avgScore: scores.reduce((a, b) => a + b, 0) / scores.length,
    }))
    .sort((a, b) => b.avgScore - a.avgScore)[0];

  return {
    bestCategory: bestCategory?.category,
    bestDuration: bestDuration?.duration,
    totalAnalyzed: topStories.length,
    recommendations: [
      bestCategory &&
        `Focus on ${bestCategory.category.replace(/_/g, " ")} content (avg score: ${Math.round(bestCategory.avgScore)})`,
      bestDuration &&
        `${bestDuration.duration.replace(/_/g, " ")} videos perform best for your audience`,
      "Generate content during peak trend windows for maximum reach",
    ].filter(Boolean),
  };
}
