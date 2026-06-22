"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Zap, Sparkles, TrendingUp, Film, BarChart3, Shield, ArrowRight,
} from "lucide-react";

const features = [
  {
    icon: TrendingUp,
    title: "Trend Discovery",
    description: "Automatically discover viral trends from Google, YouTube, Reddit, and hashtags.",
  },
  {
    icon: Sparkles,
    title: "AI Story Generation",
    description: "Generate engaging stories with viral hooks, emotional peaks, and optimized CTAs.",
  },
  {
    icon: Film,
    title: "Video Studio",
    description: "Full video production with voice, scenes, captions, and effects — all automated.",
  },
  {
    icon: Shield,
    title: "Human Review",
    description: "Nothing publishes without your explicit approval. Full control, every time.",
  },
  {
    icon: BarChart3,
    title: "Analytics & Growth",
    description: "Track views, retention, monetization progress, and optimize future content.",
  },
  {
    icon: Zap,
    title: "Workflow Automation",
    description: "Build custom automation pipelines from trend detection to publishing.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <header className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-600/20 via-transparent to-transparent" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-brand-600/10 rounded-full blur-3xl" />

        <nav className="relative z-10 flex items-center justify-between px-6 py-4 max-w-7xl mx-auto">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600">
              <Zap className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-bold">
              Story<span className="text-brand-500">Pilot</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/login">
              <Button variant="ghost">Sign In</Button>
            </Link>
            <Link href="/register">
              <Button variant="brand">Get Started</Button>
            </Link>
          </div>
        </nav>

        <div className="relative z-10 max-w-7xl mx-auto px-6 pt-20 pb-32 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-500/30 bg-brand-500/10 px-4 py-1.5 text-sm text-brand-400 mb-8">
              <Sparkles className="h-4 w-4" />
              AI-Powered Content Automation
            </div>

            <h1 className="text-5xl md:text-7xl font-bold tracking-tight max-w-4xl mx-auto">
              Create Viral Shorts{" "}
              <span className="gradient-text">On Autopilot</span>
            </h1>

            <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              Discover trends, generate stories, produce videos, review content,
              and publish to YouTube Shorts & TikTok — all from one platform.
            </p>

            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/register">
                <Button variant="brand" size="lg" className="gap-2">
                  Start Creating Free
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/login">
                <Button variant="outline" size="lg">
                  View Demo
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </header>

      {/* Features */}
      <section className="max-w-7xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <h2 className="text-3xl md:text-4xl font-bold">
            Everything You Need to Go Viral
          </h2>
          <p className="mt-4 text-muted-foreground max-w-xl mx-auto">
            From trend discovery to monetization tracking — a complete content automation pipeline.
          </p>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map((feature, i) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              viewport={{ once: true }}
            >
              <div className="group rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm p-6 hover:border-brand-500/30 transition-all h-full">
                <div className="rounded-lg bg-brand-600/10 p-3 w-fit group-hover:bg-brand-600/20 transition-colors">
                  <feature.icon className="h-6 w-6 text-brand-500" />
                </div>
                <h3 className="mt-4 text-lg font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="max-w-7xl mx-auto px-6 py-24">
        <div className="rounded-2xl bg-gradient-to-br from-brand-600 to-brand-800 p-12 text-center text-white">
          <h2 className="text-3xl md:text-4xl font-bold">
            Ready to Automate Your Content?
          </h2>
          <p className="mt-4 text-brand-100 max-w-xl mx-auto">
            Join creators using StoryPilot AI to grow their YouTube Shorts and TikTok accounts.
          </p>
          <Link href="/register">
            <Button size="lg" className="mt-8 bg-white text-brand-700 hover:bg-white/90">
              Get Started — It&apos;s Free
            </Button>
          </Link>
        </div>
      </section>

      <footer className="border-t border-border/50 py-8 text-center text-sm text-muted-foreground">
        <p>&copy; {new Date().getFullYear()} StoryPilot AI. All rights reserved.</p>
      </footer>
    </div>
  );
}
