import {
  StoryCategory,
  StoryDuration,
  StoryStatus,
  VoiceType,
  Platform,
  TrendSource,
  NotificationType,
} from "@prisma/client";

export interface GeneratedStory {
  title: string;
  hook: string;
  script: string;
  emotionalPeak: string;
  ending: string;
  callToAction: string;
  description: string;
  hashtags: string[];
  thumbnailText: string;
  metadata: Record<string, unknown>;
}

export interface AiReviewResult {
  retentionScore: number;
  viralityScore: number;
  emotionalScore: number;
  engagementScore: number;
  weakHooks: string[];
  boringSections: string[];
  repetitiveContent: string[];
  lowRetentionSegs: string[];
  improvements: Record<string, string>;
  improvedScript?: string;
}

export interface TrendOpportunity {
  keyword: string;
  source: TrendSource;
  score: number;
  viralityPrediction: number;
  volume?: number;
  growthRate?: number;
  relatedKeywords: string[];
  contentIdeas: string[];
  category?: StoryCategory;
}

export interface VideoScene {
  id: string;
  imageUrl: string;
  startTime: number;
  endTime: number;
  effect: "ken_burns" | "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "static";
  caption?: string;
}

export interface VideoRenderJob {
  storyId: string;
  videoId: string;
  scenes: VideoScene[];
  audioUrl: string;
  backgroundMusicUrl?: string;
  captions: Array<{ text: string; startTime: number; endTime: number }>;
  voiceType: VoiceType;
  duration: StoryDuration;
}

export interface WorkflowCondition {
  field: string;
  operator: "gt" | "lt" | "eq" | "gte" | "lte" | "contains";
  value: string | number | boolean;
}

export interface WorkflowAction {
  type:
    | "generate_story"
    | "generate_thumbnail"
    | "generate_voice"
    | "generate_video"
    | "send_review"
    | "schedule"
    | "notify";
  params: Record<string, unknown>;
}

export interface DashboardStats {
  totalStories: number;
  pendingReview: number;
  scheduled: number;
  published: number;
  totalViews: number;
  totalSubscribers: number;
  engagementRate: number;
  avgViralityScore: number;
}

export interface AnalyticsDataPoint {
  date: string;
  views: number;
  watchTime: number;
  subscribers: number;
  engagement: number;
  revenue: number;
}

export interface MonetizationData {
  platform: Platform;
  subscriberCount: number;
  subscriberTarget: number;
  watchHours: number;
  watchHoursTarget: number;
  followerCount: number;
  followerTarget: number;
  isMonetized: boolean;
  forecastDate?: Date;
  milestones: Array<{ name: string; target: number; current: number; completed: boolean }>;
}

export interface ChannelWithStats {
  id: string;
  name: string;
  platform: Platform;
  handle?: string;
  avatarUrl?: string;
  subscriberCount: number;
  followerCount: number;
  isConnected: boolean;
  isPrimary: boolean;
}

export interface StoryWithRelations {
  id: string;
  title: string;
  hook: string;
  script: string;
  status: StoryStatus;
  category: StoryCategory;
  duration: StoryDuration;
  retentionScore?: number | null;
  viralityScore?: number | null;
  emotionalScore?: number | null;
  engagementScore?: number | null;
  hashtags: string[];
  description?: string | null;
  createdAt: Date;
  videos?: Array<{ id: string; url: string; renderStatus: string; renderProgress: number }>;
  thumbnails?: Array<{ id: string; url: string; isSelected: boolean }>;
}

export const STORY_CATEGORIES: { value: StoryCategory; label: string; icon: string }[] = [
  { value: "HORROR", label: "Horror", icon: "👻" },
  { value: "MYSTERY", label: "Mystery", icon: "🔍" },
  { value: "TRUE_CRIME", label: "True Crime", icon: "🕵️" },
  { value: "MOTIVATION", label: "Motivation", icon: "💪" },
  { value: "BUSINESS", label: "Business", icon: "💼" },
  { value: "HISTORICAL", label: "Historical", icon: "📜" },
  { value: "TECHNOLOGY", label: "Technology", icon: "🤖" },
  { value: "RELATIONSHIPS", label: "Relationships", icon: "❤️" },
  { value: "INSPIRATIONAL", label: "Inspirational", icon: "✨" },
  { value: "LIFE_LESSONS", label: "Life Lessons", icon: "📚" },
  { value: "AI_STORIES", label: "AI Stories", icon: "🧠" },
  { value: "REDDIT_STYLE", label: "Reddit Stories", icon: "📱" },
];

export const STORY_DURATIONS: { value: StoryDuration; label: string; seconds: number }[] = [
  { value: "THIRTY_SECONDS", label: "30 seconds", seconds: 30 },
  { value: "SIXTY_SECONDS", label: "60 seconds", seconds: 60 },
  { value: "NINETY_SECONDS", label: "90 seconds", seconds: 90 },
  { value: "THREE_MINUTES", label: "3 minutes", seconds: 180 },
];

export const VOICE_TYPES: { value: VoiceType; label: string }[] = [
  { value: "MALE", label: "Male Voice" },
  { value: "FEMALE", label: "Female Voice" },
  { value: "DOCUMENTARY", label: "Documentary" },
  { value: "STORYTELLING", label: "Storytelling" },
  { value: "MOTIVATIONAL", label: "Motivational" },
];

export const NOTIFICATION_ICONS: Record<NotificationType, string> = {
  RENDER_COMPLETED: "🎬",
  STORY_GENERATED: "📝",
  UPLOAD_COMPLETED: "✅",
  UPLOAD_FAILED: "❌",
  REVIEW_REQUIRED: "👀",
  MONETIZATION_MILESTONE: "💰",
  WORKFLOW_COMPLETED: "⚡",
  SYSTEM: "🔔",
};
