import { StoryCategory, StoryDuration } from "@prisma/client";
import { generateJSON, generateText } from "./ollama";
import { GeneratedStory } from "@/types";
import { logger } from "@/lib/logger";

const CATEGORY_PROMPTS: Record<StoryCategory, string> = {
  HORROR: "Create spine-chilling horror stories with unexpected twists and psychological tension.",
  MYSTERY: "Create mysterious stories with clues, red herrings, and satisfying revelations.",
  TRUE_CRIME: "Create gripping true crime narratives based on real cases with dramatic retelling.",
  MOTIVATION: "Create powerful motivational stories that inspire action and personal growth.",
  BUSINESS: "Create compelling business stories about success, failure, and entrepreneurship lessons.",
  HISTORICAL: "Create engaging historical narratives that bring the past to life dramatically.",
  TECHNOLOGY: "Create fascinating tech stories about innovation, AI, and the digital future.",
  RELATIONSHIPS: "Create emotional relationship stories about love, loss, and human connection.",
  INSPIRATIONAL: "Create uplifting inspirational stories that touch hearts and change perspectives.",
  LIFE_LESSONS: "Create wisdom-filled life lesson stories with practical takeaways.",
  AI_STORIES: "Create meta stories about AI, consciousness, and the future of humanity.",
  REDDIT_STYLE: "Create Reddit-style first-person narrative stories with dramatic hooks and plot twists.",
};

const DURATION_WORD_COUNTS: Record<StoryDuration, { min: number; max: number }> = {
  THIRTY_SECONDS: { min: 75, max: 100 },
  SIXTY_SECONDS: { min: 150, max: 200 },
  NINETY_SECONDS: { min: 225, max: 300 },
  THREE_MINUTES: { min: 450, max: 600 },
};

function buildStoryPrompt(
  category: StoryCategory,
  duration: StoryDuration,
  trendKeyword?: string
): string {
  const wordCount = DURATION_WORD_COUNTS[duration];
  const trendContext = trendKeyword
    ? `\nIncorporate the trending topic: "${trendKeyword}" naturally into the story.`
    : "";

  return `Generate a viral short-form video story with the following requirements:

Category: ${category.replace(/_/g, " ")}
Style: ${CATEGORY_PROMPTS[category]}
Target Length: ${wordCount.min}-${wordCount.max} words (for ${duration.replace(/_/g, " ").toLowerCase()})
${trendContext}

Return a JSON object with these exact fields:
{
  "title": "Viral title (max 60 chars, curiosity-inducing)",
  "hook": "Opening hook (first 3 seconds, must stop scrolling)",
  "script": "Full story script with natural pacing and emotional beats",
  "emotionalPeak": "The most emotionally intense moment",
  "ending": "Satisfying conclusion with impact",
  "callToAction": "Engagement CTA (like, follow, comment prompt)",
  "description": "SEO-optimized video description (150-300 chars)",
  "hashtags": ["array", "of", "10-15", "relevant", "hashtags"],
  "thumbnailText": "Bold text for thumbnail (3-5 words max)"
}

Rules:
- Hook must create immediate curiosity or shock
- Script must maintain retention throughout
- Use short punchy sentences for voiceover
- Include pattern interrupts every 5-10 seconds
- End with strong emotional payoff
- Hashtags must mix trending and niche tags`;
}

const STORY_SYSTEM_PROMPT = `You are an elite viral content strategist specializing in YouTube Shorts and TikTok storytelling. 
You understand retention psychology, hook formulas, and what makes content go viral.
You write scripts optimized for vertical short-form video with voiceover narration.
Always respond with valid JSON only.`;

export async function generateStory(
  category: StoryCategory,
  duration: StoryDuration,
  trendKeyword?: string
): Promise<GeneratedStory> {
  const prompt = buildStoryPrompt(category, duration, trendKeyword);

  logger.info("Generating story", { category, duration, trendKeyword });

  const result = await generateJSON<GeneratedStory>(prompt, STORY_SYSTEM_PROMPT, {
    temperature: 0.8,
    maxTokens: 4096,
  });

  return {
    ...result,
    metadata: {
      category,
      duration,
      trendKeyword,
      generatedAt: new Date().toISOString(),
      model: process.env.OLLAMA_MODEL || "llama3",
    },
  };
}

export async function regenerateHook(
  script: string,
  category: StoryCategory
): Promise<string> {
  const prompt = `Given this ${category} story script, generate 5 alternative viral hooks (first 3 seconds).
Return JSON: { "hooks": ["hook1", "hook2", "hook3", "hook4", "hook5"] }

Script: ${script.slice(0, 500)}...`;

  const result = await generateJSON<{ hooks: string[] }>(
    prompt,
    "You are a viral hook specialist. Create scroll-stopping opening lines.",
    { temperature: 0.9 }
  );

  return result.hooks[0];
}

export async function improveScript(
  script: string,
  feedback: string
): Promise<string> {
  const prompt = `Improve this script based on feedback.

Original Script:
${script}

Feedback:
${feedback}

Return JSON: { "improvedScript": "the improved full script" }`;

  const result = await generateJSON<{ improvedScript: string }>(
    prompt,
    STORY_SYSTEM_PROMPT,
    { temperature: 0.7 }
  );

  return result.improvedScript;
}

export async function generateHashtags(
  title: string,
  category: StoryCategory,
  platform: "youtube" | "tiktok"
): Promise<string[]> {
  const prompt = `Generate optimized hashtags for a ${category} video titled "${title}" on ${platform}.
Return JSON: { "hashtags": ["tag1", "tag2", ...] }
Include mix of trending, niche, and category-specific tags. 10-15 tags total.`;

  const result = await generateJSON<{ hashtags: string[] }>(
    prompt,
    "You are a social media hashtag optimization expert.",
    { temperature: 0.6 }
  );

  return result.hashtags;
}

export async function generateTitle(
  script: string,
  category: StoryCategory
): Promise<string[]> {
  const prompt = `Generate 5 viral title options for this ${category} story.
Return JSON: { "titles": ["title1", "title2", "title3", "title4", "title5"] }

Script excerpt: ${script.slice(0, 300)}...`;

  const result = await generateJSON<{ titles: string[] }>(
    prompt,
    "You are a viral title specialist for YouTube Shorts and TikTok.",
    { temperature: 0.85 }
  );

  return result.titles;
}

export async function generateCaptions(
  script: string,
  durationSeconds: number
): Promise<Array<{ text: string; startTime: number; endTime: number }>> {
  const prompt = `Split this script into timed caption segments for a ${durationSeconds}-second video.
Each segment should be 2-5 words for readability on mobile.
Return JSON: { "captions": [{ "text": "...", "startTime": 0.0, "endTime": 2.5 }] }

Script:
${script}`;

  const result = await generateJSON<{
    captions: Array<{ text: string; startTime: number; endTime: number }>;
  }>(prompt, "You are a caption timing specialist for short-form video.", {
    temperature: 0.3,
  });

  return result.captions;
}
