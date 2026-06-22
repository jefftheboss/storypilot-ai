# StoryPilot AI — Architecture Documentation

## System Overview

StoryPilot AI is a modular, event-driven SaaS platform built for horizontal scalability. The architecture separates concerns into distinct layers that can scale independently.

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                          │
│  Next.js 15 App (SSR/CSR) · React Query · Zustand · shadcn │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS
┌──────────────────────────▼──────────────────────────────────┐
│                        API LAYER                             │
│  Next.js API Routes · NextAuth · Rate Limiting · Zod Validation│
└──────┬───────────────┬───────────────┬──────────────────────┘
       │               │               │
┌──────▼──────┐ ┌──────▼──────┐ ┌──────▼──────────────────────┐
│  PostgreSQL  │ │    Redis    │ │         MinIO               │
│  (Prisma)    │ │  (BullMQ)   │ │    (Object Storage)         │
└─────────────┘ └──────┬──────┘ └─────────────────────────────┘
                       │
              ┌────────▼────────┐
              │  Worker Pool    │
              │  (BullMQ Jobs)  │
              └───┬───┬───┬────┘
                  │   │   │
         ┌────────┘   │   └────────┐
    ┌────▼────┐  ┌────▼────┐  ┌───▼─────┐
    │ Ollama  │  │ FFmpeg  │  │ Stable  │
    │ (LLM)   │  │ (Video) │  │ Diffusion│
    └─────────┘  └─────────┘  └─────────┘
         ┌──────────────┐
         │ Coqui/Piper  │
         │    (TTS)     │
         └──────────────┘
```

## Core Modules

### 1. Trend Discovery Engine
- **Sources**: Google Trends RSS, Reddit JSON API, AI-generated predictions
- **Output**: Ranked trend opportunities with viral score predictions
- **Trigger**: Scheduled worker + manual refresh
- **Storage**: `Trends` table with 24h expiry

### 2. Story Generation Engine
- **Model**: Ollama (Llama 3 primary, Mistral fallback)
- **Categories**: 12 story types with category-specific prompts
- **Durations**: 30s, 60s, 90s, 3min with word count targets
- **Output**: Title, hook, script, CTA, hashtags, thumbnail text, metadata

### 3. AI Content Director
- **Purpose**: Second AI layer reviewing every story before user sees it
- **Scores**: Retention (0-100), Virality, Emotional, Engagement
- **Actions**: Detects weak hooks, boring sections, repetitive content
- **Auto-improve**: Rewrites script if overall score < 70

### 4. Media Production Pipeline
- **Voice**: Coqui TTS → Piper TTS fallback → silent placeholder
- **Images**: Stable Diffusion API → placeholder fallback
- **Video**: FFmpeg with Ken Burns, zoom, pan effects + caption overlay
- **Format**: 1080x1920 vertical (9:16) MP4, H.264 + AAC

### 5. Content Workflow Engine
- **Pattern**: Event-driven with BullMQ job queues
- **Queues**: 10 dedicated queues with retry/backoff
- **Approval Gate**: Status must be APPROVED before publish worker runs

### 6. Publishing Integrations
- **YouTube**: OAuth 2.0, Shorts upload, thumbnail, scheduled publish
- **TikTok**: OAuth 2.0, video upload via Content Posting API
- **Multi-account**: Multiple channels per platform per user

### 7. Analytics & Optimization
- **Collection**: Daily snapshots per channel
- **Metrics**: Views, watch time, subscribers, engagement, revenue
- **Learning**: Analyzes top-performing content to recommend categories/durations

## Data Flow

### Story Creation Flow
```
User/API → POST /api/stories
  → Queue: story-generation
    → Ollama generates story
    → Queue: ai-review
      → Content Director scores & improves
      → Status: PENDING_REVIEW
      → Notification: review required
```

### Media Production Flow
```
User approves → POST /api/stories/[id] { action: "generate_media" }
  → Parallel queues: thumbnail, voice, video-render
    → SD generates thumbnails (3 variants)
    → TTS generates voiceover
    → SD generates scene images
    → FFmpeg renders final video
    → Notification: render complete
```

### Publishing Flow
```
User approves → schedules → Queue: publish (delayed)
  → Validates APPROVED status
  → Uploads to YouTube/TikTok
  → Updates status: PUBLISHED
  → Queue: analytics-sync
  → Notification: upload complete
```

## Database Design

- **25 models** covering users, content, media, scheduling, analytics, workflows
- **Indexed** on high-query fields (userId, status, createdAt, channelId)
- **JSON fields** for flexible metadata (scenes, workflow conditions, milestones)
- **Audit trail** via AuditLog model for all user actions

## Queue Architecture

| Queue | Concurrency | Purpose |
|-------|------------|---------|
| story-generation | 3 | LLM story creation |
| ai-review | 5 | Content director review |
| thumbnail | 2 | SD image generation |
| voice | 3 | TTS generation |
| video-render | 1 | FFmpeg rendering (CPU intensive) |
| trend-discovery | 1 | External API fetching |
| publish | 2 | Platform uploads |
| analytics-sync | 5 | Platform analytics fetch |
| workflow | 3 | Automation execution |
| notification | 10 | In-app notifications |

## Monitoring

- **Prometheus**: Scrapes app metrics, Redis, PostgreSQL
- **Grafana**: Pre-configured dashboards for system health
- **Winston**: Structured JSON logging with file rotation in production

## Deployment Topology

### Development
```
localhost:3000  → Next.js dev server
localhost:3001  → Worker process
localhost:5432  → PostgreSQL
localhost:6379  → Redis
localhost:9000  → MinIO
localhost:11434 → Ollama
```

### Production (Docker Compose)
```
app:3000        → Next.js standalone
worker          → BullMQ workers (scalable replicas)
postgres:5432   → PostgreSQL with persistent volume
redis:6379      → Redis with AOF persistence
minio:9000      → MinIO object storage
ollama:11434    → LLM inference (GPU optional)
prometheus:9090 → Metrics collection
grafana:3001    → Dashboards
```
