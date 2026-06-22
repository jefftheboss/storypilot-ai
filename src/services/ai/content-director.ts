import { generateJSON } from "./ollama";
import { AiReviewResult } from "@/types";
import { logger } from "@/lib/logger";

const REVIEW_SYSTEM_PROMPT = `You are the AI Content Director for StoryPilot AI — an elite reviewer specializing in short-form video retention optimization.
You analyze stories for YouTube Shorts and TikTok, identifying weaknesses and scoring content potential.
You understand viral psychology, retention curves, and engagement patterns.
Always respond with valid JSON only. Scores must be integers 0-100.`;

function buildReviewPrompt(story: {
  title: string;
  hook: string;
  script: string;
  category: string;
  duration: string;
}): string {
  return `Analyze this short-form video story and provide a comprehensive review.

Title: ${story.title}
Category: ${story.category}
Duration: ${story.duration}
Hook: ${story.hook}
Script:
${story.script}

Return JSON with this exact structure:
{
  "retentionScore": 0-100,
  "viralityScore": 0-100,
  "emotionalScore": 0-100,
  "engagementScore": 0-100,
  "weakHooks": ["specific issues with the hook"],
  "boringSections": ["sections that may lose viewers with timestamps/descriptions"],
  "repetitiveContent": ["repetitive phrases or ideas"],
  "lowRetentionSegs": ["segments likely to cause drop-off"],
  "improvements": {
    "hook": "suggested hook improvement",
    "pacing": "pacing suggestions",
    "emotional": "emotional engagement tips",
    "cta": "CTA improvement",
    "shareability": "shareability enhancement"
  },
  "improvedScript": "full improved script if overall score < 70, otherwise null"
}

Scoring criteria:
- Retention: Hook strength, pacing, pattern interrupts, no dead zones
- Virality: Shareability, relatability, controversy/surprise, trend alignment
- Emotional: Peak moments, empathy triggers, satisfaction arc
- Engagement: CTA strength, comment bait, community hooks`;
}

export async function reviewStory(story: {
  title: string;
  hook: string;
  script: string;
  category: string;
  duration: string;
}): Promise<AiReviewResult> {
  logger.info("AI Content Director reviewing story", { title: story.title });

  const prompt = buildReviewPrompt(story);

  const result = await generateJSON<AiReviewResult>(prompt, REVIEW_SYSTEM_PROMPT, {
    temperature: 0.4,
    maxTokens: 4096,
  });

  return {
    retentionScore: clampScore(result.retentionScore),
    viralityScore: clampScore(result.viralityScore),
    emotionalScore: clampScore(result.emotionalScore),
    engagementScore: clampScore(result.engagementScore),
    weakHooks: result.weakHooks || [],
    boringSections: result.boringSections || [],
    repetitiveContent: result.repetitiveContent || [],
    lowRetentionSegs: result.lowRetentionSegs || [],
    improvements: result.improvements || {},
    improvedScript: result.improvedScript || undefined,
  };
}

function clampScore(score: number): number {
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function getOverallScore(review: AiReviewResult): number {
  return Math.round(
    (review.retentionScore +
      review.viralityScore +
      review.emotionalScore +
      review.engagementScore) /
      4
  );
}

export function shouldAutoImprove(review: AiReviewResult): boolean {
  return getOverallScore(review) < 70 && !!review.improvedScript;
}

export async function quickScore(script: string): Promise<number> {
  const prompt = `Rate this short-form video script's viral potential 0-100.
Return JSON: { "score": number, "reason": "brief reason" }

Script: ${script.slice(0, 1000)}`;

  const result = await generateJSON<{ score: number }>(
    prompt,
    "You are a viral content scoring expert.",
    { temperature: 0.3 }
  );

  return clampScore(result.score);
}
