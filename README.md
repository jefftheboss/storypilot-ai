# StoryPilot AI

AI-powered content automation platform for YouTube Shorts and TikTok creators.

## Features

- **Trend Discovery** — Google Trends, YouTube, Reddit, hashtags
- **AI Story Generation** — Ollama (Llama 3, Mistral) with 12 story categories
- **AI Content Director** — Automated review with retention, virality, emotional, and engagement scores
- **Video Production** — FFmpeg pipeline with Ken Burns effects, captions, voice sync
- **Voice Generation** — Coqui TTS / Piper TTS with 5 voice types
- **Image Generation** — Stable Diffusion / SDXL for scenes and thumbnails
- **Human Review** — Nothing publishes without explicit approval
- **Content Calendar** — Schedule and manage publishing queue
- **YouTube & TikTok** — OAuth integration, upload, analytics sync
- **Analytics Dashboard** — Views, retention, engagement, revenue
- **Monetization Tracker** — Progress toward YouTube Partner & TikTok Creator programs
- **Workflow Automation** — Zapier-like custom automation builder
- **Admin Panel** — User management, queue monitoring, system health

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, TypeScript, TailwindCSS, shadcn/ui, Framer Motion |
| Backend | Next.js API Routes, Node.js |
| Database | PostgreSQL + Prisma ORM |
| Auth | NextAuth.js (Credentials + Google OAuth) |
| Storage | MinIO (S3-compatible) |
| Queue | Redis + BullMQ |
| AI Text | Ollama (Llama 3, Mistral, Gemma) |
| AI Voice | Coqui TTS, Piper TTS |
| AI Image | Stable Diffusion / SDXL |
| Video | FFmpeg |
| Monitoring | Prometheus + Grafana |
| Logging | Winston |
| Deployment | Docker + Docker Compose, **Railway / Render (cloud)** |

## Cloud deployment (recommended — no load on your PC)

Run StoryPilot entirely online and open it from **any phone or laptop** in the browser. Your PC does not run Docker, AI, or databases.

| Service | Provider | Cost |
|---------|----------|------|
| App + Worker | [Railway](https://railway.app) | ~$5/mo credit |
| Database | [Neon](https://neon.tech) | Free tier |
| Redis | [Upstash](https://upstash.com) | Free tier |
| Files | [Cloudflare R2](https://cloudflare.com/r2) | Free tier |

**Full guide:** [docs/CLOUD-DEPLOY.md](docs/CLOUD-DEPLOY.md)

**Neon/Upstash won't load? (MTN, ISP blocks):** use [docs/MTN-RAILWAY-DEPLOY.md](docs/MTN-RAILWAY-DEPLOY.md) — Postgres + Redis inside Railway only.

Quick summary:
1. Push repo to GitHub
2. Create Neon + Upstash + R2 (free accounts)
3. Deploy on Railway — web (`Dockerfile`) + worker (`Dockerfile.worker`)
4. Paste env vars from `.env.cloud.example`
5. Run `npx prisma db push` and `npm run db:seed` in Railway shell

## System Requirements

| | **Minimum (Lite)** | **Recommended (Full)** |
|---|-------------------|------------------------|
| CPU | 4 cores | 8+ cores |
| RAM | 8 GB (~4 GB in use) | 32 GB |
| GPU | Not required | NVIDIA 8+ GB VRAM |
| Disk | 20 GB SSD | 200 GB SSD |
| Docker | Optional (infra only) | Required |
| FFmpeg | For video render | For video render |

See [docs/LITE-MODE.md](docs/LITE-MODE.md) for lite vs full details.

## Quick Start

### Windows (Lite — recommended for modest PCs)

```powershell
cd storypilot-ai
.\scripts\setup-windows.ps1
```

Then open two terminals:

```powershell
& "C:\Program Files\nodejs\npm.cmd" run dev:lite
& "C:\Program Files\nodejs\npm.cmd" run worker:lite
```

Uses `docker-compose.lite.yml` (postgres, redis, minio only). No GPU required.

### Standard (Full stack)

#### Prerequisites

- Node.js 20+
- Docker & Docker Compose (for infra and optional AI)
- FFmpeg (for local video rendering)

#### 1. Clone & Install

```bash
git clone <repo-url> storypilot-ai
cd storypilot-ai
cp .env.lite.example .env   # lite mode
# or: cp .env.example .env  # full mode
npm install
```

#### 2. Start Infrastructure

```bash
# Lite (postgres, redis, minio only)
docker compose -f docker-compose.lite.yml up -d
# or: docker compose --profile lite up -d

# Full (+ AI when ready)
docker compose --profile lite --profile ai up -d
```

#### 3. Database Setup

```bash
npx prisma generate
npx prisma db push
npm run db:seed
```

#### 4. Start Development

```bash
# Terminal 1: Next.js app
npm run dev:lite   # or npm run dev

# Terminal 2: Background workers
npm run worker:lite   # or npm run worker:dev
```

Open [http://localhost:3000](http://localhost:3000)

### Demo Accounts

| Email | Password | Role |
|-------|----------|------|
| admin@storypilot.ai | admin123! | Super Admin |
| demo@storypilot.ai | demo123! | Creator |

## Lite Mode

Run the platform on a modest PC without GPU or heavy AI containers:

- **Docker**: postgres, redis, minio only (`docker-compose.lite.yml` or `--profile lite`)
- **Local**: Next.js app + worker (`npm run dev:lite`, `npm run worker:lite`)
- **Optional AI**: Install [Ollama](https://ollama.com) locally for story generation
- **Fallbacks**: placeholder images/voice when SD/TTS unavailable; story gen needs Ollama

Full guide: [docs/LITE-MODE.md](docs/LITE-MODE.md)

## Production Deployment

```bash
# Lite infrastructure only
docker compose -f docker-compose.lite.yml up -d

# Full stack with all AI services and monitoring
docker compose --profile lite --profile ai --profile monitoring --profile app up -d
```

### Environment Variables

See `.env.example` for all configuration options. Critical variables:

- `DATABASE_URL` — PostgreSQL connection string
- `NEXTAUTH_SECRET` — JWT secret (min 32 chars)
- `REDIS_URL` — Redis connection for queues
- `OLLAMA_BASE_URL` — Self-hosted LLM endpoint
- `GOOGLE_CLIENT_ID/SECRET` — YouTube OAuth
- `TIKTOK_CLIENT_KEY/SECRET` — TikTok OAuth

## Project Structure

```
storypilot-ai/
├── src/
│   ├── app/                    # Next.js App Router pages & API
│   │   ├── api/                # REST API endpoints
│   │   ├── dashboard/          # Authenticated dashboard pages
│   │   ├── login/              # Auth pages
│   │   └── page.tsx            # Landing page
│   ├── components/             # React components
│   │   ├── ui/                 # shadcn/ui primitives
│   │   ├── layout/             # Sidebar, header, dashboard layout
│   │   └── dashboard/          # Dashboard-specific components
│   ├── services/               # Business logic
│   │   ├── ai/                 # Ollama, story gen, content director
│   │   ├── media/              # Voice, image, video generation
│   │   ├── trends/             # Trend discovery engine
│   │   ├── integrations/       # YouTube, TikTok APIs
│   │   ├── workflow/           # Automation engine
│   │   ├── analytics/          # Analytics & monetization
│   │   ├── notifications/      # Notification system
│   │   └── content/            # Story pipeline orchestration
│   ├── workers/                # BullMQ background workers
│   ├── lib/                    # Utilities (db, redis, minio, auth, queue)
│   ├── stores/                 # Zustand state management
│   └── types/                  # TypeScript type definitions
├── prisma/                     # Database schema & migrations
├── monitoring/                 # Prometheus & Grafana configs
├── scripts/                    # Database init scripts
├── docs/                       # Architecture & security documentation
├── docker-compose.yml          # Full infrastructure stack
├── Dockerfile                  # Production app container
└── Dockerfile.worker           # Background worker container
```

## Content Workflow

```
Trend Discovery → Story Generation → AI Review → Thumbnail Generation
→ Voice Generation → Video Rendering → User Review → Approval
→ Scheduling → Publishing → Analytics → Optimization
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | User registration |
| GET/POST | `/api/stories` | List/create stories |
| GET/PATCH/POST | `/api/stories/[id]` | Story CRUD & actions |
| GET/POST | `/api/trends` | Trend discovery |
| GET | `/api/analytics` | Analytics data |
| GET/PATCH | `/api/schedules` | Content calendar |
| GET/POST/PATCH | `/api/workflows` | Automation workflows |
| GET/DELETE | `/api/channels` | Platform connections |
| GET/PATCH | `/api/notifications` | Notifications |
| GET | `/api/admin` | Admin panel data |

## Security

- JWT-based authentication via NextAuth
- Rate limiting on all API routes
- Input validation with Zod schemas
- CSRF protection via NextAuth
- Audit logging for all user actions
- No content publishes without explicit approval
- OAuth tokens encrypted at rest

See [docs/SECURITY.md](docs/SECURITY.md) for full security documentation.

## Scaling

Designed for 100,000+ creators. See [docs/SCALING.md](docs/SCALING.md) for scaling strategy.

## License

MIT
