import { StoryCategory, TrendSource } from "@prisma/client";
import { generateJSON } from "./ollama";
import { TrendOpportunity } from "@/types";
import { logger } from "@/lib/logger";
import prisma from "@/lib/db";

const REDDIT_SUBREDDITS = [
  "AskReddit", "tifu", "relationships", "nosleep", "Glitch_in_the_Matrix",
  "confession", "AmItheAsshole", "pettyrevenge", "MaliciousCompliance",
];

export async function fetchGoogleTrends(keyword?: string): Promise<TrendOpportunity[]> {
  try {
    // Google Trends RSS feed (public, no API key needed)
    const url = keyword
      ? `https://trends.google.com/trends/trendingsearches/daily/rss?geo=US`
      : `https://trends.google.com/trends/trendingsearches/daily/rss?geo=US`;

    const response = await fetch(url, {
      headers: { "User-Agent": "StoryPilotAI/1.0" },
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      logger.warn("Google Trends fetch failed", { status: response.status });
      return generateSyntheticTrends("GOOGLE_TRENDS", keyword);
    }

    const text = await response.text();
    const trends = parseTrendsRSS(text, "GOOGLE_TRENDS");
    return trends.length > 0 ? trends : generateSyntheticTrends("GOOGLE_TRENDS", keyword);
  } catch (error) {
    logger.warn("Google Trends error, using AI-generated trends", { error });
    return generateSyntheticTrends("GOOGLE_TRENDS", keyword);
  }
}

function parseTrendsRSS(xml: string, source: TrendSource): TrendOpportunity[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  return items.slice(0, 10).map((item, index) => {
    const titleMatch = item.match(/<title>(.*?)<\/title>/);
    const keyword = titleMatch?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "").trim() || `Trend ${index + 1}`;
    return {
      keyword,
      source,
      score: Math.max(50, 95 - index * 5),
      viralityPrediction: Math.max(40, 90 - index * 4),
      relatedKeywords: [],
      contentIdeas: [`Create a story about ${keyword}`],
    };
  });
}

export async function fetchRedditTrends(): Promise<TrendOpportunity[]> {
  try {
    const trends: TrendOpportunity[] = [];

    for (const subreddit of REDDIT_SUBREDDITS.slice(0, 5)) {
      const url = `https://www.reddit.com/r/${subreddit}/hot.json?limit=5`;
      const response = await fetch(url, {
        headers: { "User-Agent": "StoryPilotAI/1.0" },
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) continue;

      const data = await response.json();
      const posts = data?.data?.children || [];

      for (const post of posts.slice(0, 3)) {
        const p = post.data;
        if (p.stickied || p.over_18) continue;

        trends.push({
          keyword: p.title.slice(0, 100),
          source: "REDDIT",
          score: Math.min(95, Math.round(Math.log10(p.score + 1) * 20)),
          viralityPrediction: Math.min(90, Math.round(Math.log10(p.num_comments + 1) * 25)),
          volume: p.score,
          relatedKeywords: [subreddit],
          contentIdeas: [
            `Reddit-style story inspired by: ${p.title.slice(0, 60)}`,
            `Dramatic retelling from r/${subreddit}`,
          ],
          category: "REDDIT_STYLE",
        });
      }
    }

    return trends.length > 0 ? trends : generateSyntheticTrends("REDDIT");
  } catch (error) {
    logger.warn("Reddit trends error", { error });
    return generateSyntheticTrends("REDDIT");
  }
}

export async function fetchYouTubeTrends(): Promise<TrendOpportunity[]> {
  // YouTube trending requires API key - use AI to analyze current trends
  return generateSyntheticTrends("YOUTUBE");
}

async function generateSyntheticTrends(
  source: TrendSource,
  keyword?: string
): Promise<TrendOpportunity[]> {
  const prompt = keyword
    ? `Analyze the trending topic "${keyword}" and generate content opportunities for short-form video.
Return JSON: { "trends": [{ "keyword": "...", "score": 0-100, "viralityPrediction": 0-100, "relatedKeywords": [], "contentIdeas": [], "category": "STORY_CATEGORY" }] }
Generate 5 related trend opportunities.`
    : `Generate current trending topics for YouTube Shorts and TikTok storytelling content as of today.
Focus on viral potential in: horror, mystery, motivation, true crime, relationships, AI stories.
Return JSON: { "trends": [{ "keyword": "...", "score": 0-100, "viralityPrediction": 0-100, "relatedKeywords": [], "contentIdeas": [], "category": "STORY_CATEGORY" }] }
Generate 10 trend opportunities ranked by viral potential.`;

  const result = await generateJSON<{
    trends: Array<{
      keyword: string;
      score: number;
      viralityPrediction: number;
      relatedKeywords: string[];
      contentIdeas: string[];
      category?: string;
    }>;
  }>(
    prompt,
    "You are a viral trend analyst specializing in short-form video content.",
    { temperature: 0.7 }
  );

  return result.trends.map((t) => ({
    keyword: t.keyword,
    source,
    score: t.score,
    viralityPrediction: t.viralityPrediction,
    relatedKeywords: t.relatedKeywords,
    contentIdeas: t.contentIdeas,
    category: t.category as StoryCategory | undefined,
  }));
}

export async function discoverTrends(): Promise<TrendOpportunity[]> {
  logger.info("Starting trend discovery");

  const [googleTrends, redditTrends, youtubeTrends] = await Promise.all([
    fetchGoogleTrends(),
    fetchRedditTrends(),
    fetchYouTubeTrends(),
  ]);

  const allTrends = [...googleTrends, ...redditTrends, ...youtubeTrends]
    .sort((a, b) => b.score - a.score)
    .slice(0, 50);

  // Persist trends to database
  for (const trend of allTrends) {
    await prisma.trend.upsert({
      where: {
        id: `${trend.source}-${trend.keyword.slice(0, 50)}`.replace(/\s/g, "-"),
      },
      create: {
        id: `${trend.source}-${trend.keyword.slice(0, 50)}`.replace(/\s/g, "-"),
        keyword: trend.keyword,
        source: trend.source,
        score: trend.score,
        viralityPrediction: trend.viralityPrediction,
        volume: trend.volume,
        growthRate: trend.growthRate,
        relatedKeywords: trend.relatedKeywords,
        contentIdeas: trend.contentIdeas,
        category: trend.category,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
      update: {
        score: trend.score,
        viralityPrediction: trend.viralityPrediction,
        fetchedAt: new Date(),
      },
    });
  }

  logger.info(`Discovered ${allTrends.length} trends`);
  return allTrends;
}

export async function getStoredTrends(limit = 20) {
  return prisma.trend.findMany({
    where: {
      OR: [
        { expiresAt: null },
        { expiresAt: { gt: new Date() } },
      ],
    },
    orderBy: { score: "desc" },
    take: limit,
  });
}

export async function getTrendRecommendations(
  category?: StoryCategory
): Promise<TrendOpportunity[]> {
  const trends = await prisma.trend.findMany({
    where: category ? { category } : undefined,
    orderBy: { score: "desc" },
    take: 10,
  });

  return trends.map((t) => ({
    keyword: t.keyword,
    source: t.source,
    score: t.score,
    viralityPrediction: t.viralityPrediction || 0,
    volume: t.volume || undefined,
    growthRate: t.growthRate || undefined,
    relatedKeywords: t.relatedKeywords,
    contentIdeas: t.contentIdeas,
    category: t.category || undefined,
  }));
}
