import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding StoryPilot AI database...");

  const adminPassword = await bcrypt.hash("admin123!", 12);
  const demoPassword = await bcrypt.hash("demo123!", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@storypilot.ai" },
    update: {},
    create: {
      email: "admin@storypilot.ai",
      name: "Admin User",
      passwordHash: adminPassword,
      role: "SUPER_ADMIN",
      plan: "ENTERPRISE",
      settings: { create: {} },
    },
  });

  const demo = await prisma.user.upsert({
    where: { email: "demo@storypilot.ai" },
    update: {},
    create: {
      email: "demo@storypilot.ai",
      name: "Demo Creator",
      passwordHash: demoPassword,
      role: "CREATOR",
      plan: "PRO",
      settings: {
        create: {
          defaultCategory: "MOTIVATION",
          defaultDuration: "SIXTY_SECONDS",
          defaultVoice: "STORYTELLING",
        },
      },
    },
  });

  // Seed trends
  const trends = [
    { keyword: "AI consciousness stories", source: "GOOGLE_TRENDS" as const, score: 92, category: "AI_STORIES" as const },
    { keyword: "Reddit relationship drama", source: "REDDIT" as const, score: 88, category: "REDDIT_STYLE" as const },
    { keyword: "True crime unsolved mysteries", source: "YOUTUBE" as const, score: 85, category: "TRUE_CRIME" as const },
    { keyword: "Motivation morning routine", source: "HASHTAG" as const, score: 82, category: "MOTIVATION" as const },
    { keyword: "Horror camping stories", source: "KEYWORD" as const, score: 79, category: "HORROR" as const },
  ];

  for (const trend of trends) {
    await prisma.trend.upsert({
      where: { id: `seed-${trend.keyword.slice(0, 20).replace(/\s/g, "-")}` },
      create: {
        id: `seed-${trend.keyword.slice(0, 20).replace(/\s/g, "-")}`,
        keyword: trend.keyword,
        source: trend.source,
        score: trend.score,
        viralityPrediction: trend.score - 5,
        category: trend.category,
        relatedKeywords: [],
        contentIdeas: [`Create a ${trend.category} story about ${trend.keyword}`],
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
      update: {},
    });
  }

  console.log("Seed complete!");
  console.log("Admin: admin@storypilot.ai / admin123!");
  console.log("Demo:  demo@storypilot.ai / demo123!");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
