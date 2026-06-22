# Deploy StoryPilot AI to the Cloud

Run everything online so **your PC does nothing** — open the app from any laptop or phone in the browser.

## Why not run locally?

| Local PC | Cloud |
|----------|-------|
| Uses your RAM/CPU | Runs on remote servers |
| Only works on one machine | Works on phone, tablet, any laptop |
| Docker + AI can hang PC | Heavy work happens in the cloud |

## Recommended stack (free tiers available)

| Service | Provider | Free tier | Purpose |
|---------|----------|-----------|---------|
| **Web app** | [Railway](https://railway.app) | $5/mo credit | Next.js UI + API |
| **Background jobs** | Railway (2nd service) | same credit | Video, stories, uploads |
| **Database** | [Neon](https://neon.tech) | 512 MB free | PostgreSQL |
| **Queue/cache** | [Upstash](https://upstash.com) | 10k cmds/day | Redis for BullMQ |
| **File storage** | [Cloudflare R2](https://cloudflare.com/r2) | 10 GB free | Videos, images, audio |

**Estimated cost:** $0–15/month on free tiers. No GPU needed for dashboard, calendar, review, and scheduling.

**AI story generation** (optional later): add a GPU service on Railway or use [Ollama on a small VPS](https://ollama.com).

---

## Step-by-step (≈30 minutes)

### 1. Push code to GitHub

```powershell
cd C:\Users\HP\storypilot-ai
git add .
git commit -m "Prepare cloud deployment"
git remote add origin https://github.com/YOUR_USERNAME/storypilot-ai.git
git push -u origin main
```

### 2. Create Neon database (free)

1. Go to [neon.tech](https://neon.tech) → Sign up
2. **New Project** → name `storypilot`
3. Copy the **connection string** (starts with `postgresql://`)
4. Save it — you'll paste into Railway as `DATABASE_URL`

### 3. Create Upstash Redis (free)

1. Go to [upstash.com](https://upstash.com) → Sign up
2. **Create Database** → name `storypilot-redis`
3. Copy the **Redis URL** (starts with `rediss://`)
4. Save as `REDIS_URL`

### 4. Create Cloudflare R2 storage (free)

1. [Cloudflare Dashboard](https://dash.cloudflare.com) → **R2** → **Create bucket** → `storypilot-assets`
2. **Manage R2 API Tokens** → Create token with Object Read & Write
3. Note: Access Key ID, Secret Access Key, endpoint URL
4. Optional: enable **Public access** on bucket for a `pub-xxx.r2.dev` URL

Set in env:
```
MINIO_ENDPOINT=xxxx.r2.cloudflarestorage.com
MINIO_PORT=443
MINIO_USE_SSL=true
MINIO_REGION=auto
MINIO_ACCESS_KEY=<r2 access key>
MINIO_SECRET_KEY=<r2 secret>
MINIO_BUCKET=storypilot-assets
MINIO_PUBLIC_URL=https://pub-xxx.r2.dev
```

### 5. Deploy on Railway

1. Go to [railway.app](https://railway.app) → Sign up with GitHub
2. **New Project** → **Deploy from GitHub repo** → select `storypilot-ai`

#### Service A — Web app

1. Railway detects the repo. Set **Root Directory** to `/`
2. Settings → **Build**: Dockerfile `Dockerfile`
3. Settings → **Deploy** → Health check: `/api/health`
4. **Variables** → paste all from `.env.cloud.example` (fill in real values)
5. Generate `NEXTAUTH_SECRET`:
   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
6. Set `NEXTAUTH_URL` to your Railway public URL (e.g. `https://storypilot-production.up.railway.app`)
7. **Generate Domain** in Railway → Settings → Networking

#### Service B — Worker

1. In the same project: **+ New** → **GitHub Repo** → same repo
2. Settings → **Build**: Dockerfile `Dockerfile.worker`
3. Copy **the same environment variables** from Service A
4. Worker has no public URL — it runs background jobs only

### 6. Initialize database

In Railway → Web service → **Shell** (or local with Railway CLI):

```bash
npx prisma db push
npm run db:seed
```

### 7. Open your app

Visit your Railway URL from **any device**:

- Phone browser → `https://your-app.up.railway.app`
- Login: `demo@storypilot.ai` / `demo123!`

Your PC can stay off — everything runs in the cloud.

---

## Environment variables checklist

Copy `.env.cloud.example` and fill every value:

- [ ] `DATABASE_URL` — Neon
- [ ] `REDIS_URL` — Upstash (`rediss://...`)
- [ ] `NEXTAUTH_URL` — your Railway web URL
- [ ] `NEXTAUTH_SECRET` — random 32+ chars
- [ ] `MINIO_*` — Cloudflare R2 credentials
- [ ] OAuth redirect URIs — use cloud URL, not localhost

---

## Mobile access

The app is responsive. After deploy:

1. Open your Railway URL on your phone
2. **Add to Home Screen** (iOS/Android) for an app-like icon
3. No install required — works in Chrome/Safari

---

## What works without AI in the cloud

| Feature | Cloud (no AI) |
|---------|----------------|
| Login, dashboard | ✅ |
| Review & approve stories | ✅ |
| Content calendar | ✅ |
| Workflows | ✅ |
| Analytics UI | ✅ |
| Story generation | ❌ until Ollama URL is set |
| Video render | ✅ if FFmpeg in worker container |

To add AI later, deploy Ollama on a GPU Railway service or VPS and set:
```
OLLAMA_BASE_URL=https://your-ollama-server:11434
```

---

## Alternative: Render.com

See `render.yaml` in the repo for a Render Blueprint. Same env vars from `.env.cloud.example`.

---

## Alternative: Single VPS ($6/mo)

If you prefer one server:

```bash
# On a Linux VPS (Hetzner, DigitalOcean, etc.)
git clone your-repo && cd storypilot-ai
docker compose --profile lite --profile app up -d
```

Point a domain at the VPS IP. Cheapest “everything in one box” option.

---

## Why not Netlify alone?

Netlify is great for static sites and serverless functions, but StoryPilot needs:

- Long-running **workers** (video rendering, queues)
- **Redis** + **BullMQ**
- **FFmpeg** in containers

Use **Railway + Neon + Upstash + R2** instead, or a VPS with Docker.

---

## Troubleshooting

| Issue | Fix |
|-------|-----|
| 503 on `/api/health` | Check `DATABASE_URL`, Neon IP allowlist |
| Jobs never run | Verify worker service is deployed with same `REDIS_URL` |
| Upload fails | Check R2 credentials and bucket name |
| Login redirect loop | `NEXTAUTH_URL` must match exact Railway URL (https, no trailing slash) |
| OAuth fails | Update Google/TikTok redirect URIs to cloud URL |

---

## After deploy — local PC

You only need a browser. Optional local use:

```powershell
# Just clone for editing code — no Docker, no npm run dev required daily
git pull
# Push changes → Railway auto-redeploys
```

Your PC never runs Postgres, Redis, or AI again.
