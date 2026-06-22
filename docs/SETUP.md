# StoryPilot AI — Setup Guide

## System Requirements

| Resource | Minimum (Lite) | Recommended (Full) |
|----------|----------------|---------------------|
| CPU | 4 cores | 8+ cores |
| RAM | 8 GB (~4 GB active) | 32 GB |
| GPU | None | NVIDIA 8+ GB VRAM |
| Disk | 20 GB SSD | 200 GB SSD |
| OS | Windows 10+, macOS 12+, Ubuntu 20.04+ | Ubuntu 22.04 LTS |
| Docker | Optional (infra) | Required |
| FFmpeg | For video render | For video render |

**Lite mode** (~4 GB RAM): postgres + redis + minio in Docker; app runs locally. See [LITE-MODE.md](./LITE-MODE.md).

**Full mode** (~16–32 GB RAM): adds Ollama, Stable Diffusion, Coqui TTS, Prometheus, Grafana.

## Windows Quick Start

### Fix: "npm.ps1 cannot be loaded" (PowerShell)

PowerShell runs `npm.ps1` by default, which is blocked when script execution is disabled.

**Option A — Use `.cmd` shims (no policy change):**

```powershell
cd C:\Users\HP\storypilot-ai
& "C:\Program Files\nodejs\npm.cmd" install
& "C:\Program Files\nodejs\npx.cmd" prisma generate
```

**Option B — Allow scripts for your user (one-time):**

```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

After that, plain `npm install` works in new terminals.

### Fix: "docker is not recognized"

Install **Docker Desktop for Windows**:  
https://docs.docker.com/desktop/setup/install/windows-install/

1. Run the installer (enable WSL 2 if prompted).
2. Restart the PC.
3. Open **Docker Desktop** and wait until it says "Running".
4. Open a **new** PowerShell window, then:

```powershell
cd C:\Users\HP\storypilot-ai
docker compose up -d postgres redis minio
```

**Without Docker:** use a free cloud PostgreSQL (e.g. [Neon](https://neon.tech) or [Supabase](https://supabase.com)), set `DATABASE_URL` in `.env`, then run `npx prisma db push`. Redis/MinIO are still needed for full features; Docker is the easiest way to run them locally.

### Automated setup script

```powershell
cd C:\Users\HP\storypilot-ai
.\scripts\setup-windows.ps1
```

The script uses `npm.cmd` / `npx.cmd`, optionally sets `RemoteSigned` for CurrentUser, checks Docker, creates `.env`, runs `npm install`, and runs `prisma generate`.

### Manual commands (copy-paste)

```powershell
cd C:\Users\HP\storypilot-ai
copy .env.example .env
& "C:\Program Files\nodejs\npm.cmd" install
& "C:\Program Files\nodejs\npx.cmd" prisma generate
docker compose up -d postgres redis minio
& "C:\Program Files\nodejs\npx.cmd" prisma db push
& "C:\Program Files\nodejs\npm.cmd" run db:seed
```

**Terminal 1 — app:**

```powershell
cd C:\Users\HP\storypilot-ai
& "C:\Program Files\nodejs\npm.cmd" run dev
```

**Terminal 2 — workers:**

```powershell
cd C:\Users\HP\storypilot-ai
& "C:\Program Files\nodejs\npm.cmd" run worker:dev
```

Open http://localhost:3000 — demo: `demo@storypilot.ai` / `demo123!`

### Windows: npm tar / antivirus errors

If `npm install` shows `TAR_ENTRY_ERROR UNKNOWN`:

```powershell
Remove-Item -Recurse -Force node_modules -ErrorAction SilentlyContinue
Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue
& "C:\Program Files\nodejs\npm.cmd" install
```

Add `C:\Users\HP\storypilot-ai` to Windows Defender exclusions temporarily, or close other tools scanning the folder.

## Step-by-Step Setup

### 1. Install Prerequisites

**Node.js 20+**
```bash
# Windows (via winget)
winget install OpenJS.NodeJS.LTS

# macOS
brew install node@20

# Ubuntu
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**Docker & Docker Compose**
```bash
# Ubuntu
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# Windows/macOS: Install Docker Desktop
```

**FFmpeg**
```bash
# Ubuntu
sudo apt install ffmpeg

# macOS
brew install ffmpeg

# Windows
winget install Gyan.FFmpeg
```

### 2. Clone & Configure

```bash
git clone <repo-url> storypilot-ai
cd storypilot-ai
cp .env.lite.example .env   # lite mode (modest PC)
# cp .env.example .env       # full mode
```

Edit `.env` with your settings. At minimum, set:
```
NEXTAUTH_SECRET=<generate-a-32-char-random-string>
```

Generate a secret:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Start Infrastructure Services

```bash
# Lite: postgres, redis, minio only (~1–2 GB RAM)
docker compose -f docker-compose.lite.yml up -d
# or: docker compose --profile lite up -d

# Wait for services to be healthy
docker compose -f docker-compose.lite.yml ps
```

### 4. Install Dependencies & Setup Database

```bash
npm install
npx prisma generate
npx prisma db push
npm run db:seed
```

### 5. Start AI Services (Optional — Full Mode)

```bash
# Requires Docker and significant RAM/GPU
docker compose --profile ai up -d
docker compose run --rm ollama-init

# Or install Ollama locally (lighter on Windows):
# https://ollama.com — then set OLLAMA_BASE_URL=http://localhost:11434
```

> Without AI services, images/voice use placeholders. Story generation requires Ollama (local or Docker). UI and workflows still work.

### 6. Start the Application

```bash
# Terminal 1: Web application
npm run dev:lite   # lite env; or npm run dev

# Terminal 2: Background workers (WORKER_CONCURRENCY=1 in .env.lite)
npm run worker:lite   # or npm run worker:dev
```

### 7. Access the Platform

| Service | URL | Lite mode |
|---------|-----|-----------|
| Application | http://localhost:3000 | Yes |
| MinIO Console | http://localhost:9001 | Yes |
| Grafana | http://localhost:3001 | Full only |
| Prometheus | http://localhost:9090 | Full only |
| Prisma Studio | http://localhost:5555 (run `npm run db:studio`) | Yes |

### 8. Login

Use the seeded demo accounts:
- **Admin**: admin@storypilot.ai / admin123!
- **Creator**: demo@storypilot.ai / demo123!

## Platform Integrations Setup

### YouTube OAuth
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a project and enable YouTube Data API v3
3. Create OAuth 2.0 credentials (Web application)
4. Add redirect URI: `http://localhost:3000/api/integrations/youtube/callback`
5. Set in `.env`:
   ```
   GOOGLE_CLIENT_ID=your-client-id
   GOOGLE_CLIENT_SECRET=your-client-secret
   ```

### TikTok OAuth
1. Go to [TikTok Developer Portal](https://developers.tiktok.com)
2. Create an app with Content Posting API access
3. Add redirect URI: `http://localhost:3000/api/integrations/tiktok/callback`
4. Set in `.env`:
   ```
   TIKTOK_CLIENT_KEY=your-client-key
   TIKTOK_CLIENT_SECRET=your-client-secret
   ```

## Production Deployment

### Full Docker Deployment
```bash
docker compose --profile lite --profile ai --profile monitoring --profile app up -d --build

docker compose exec app npx prisma db push
docker compose exec app npm run db:seed
```

### Environment-Specific Configuration
```bash
# Production .env changes
NODE_ENV=production
NEXTAUTH_URL=https://your-domain.com
DATABASE_URL=postgresql://user:pass@postgres:5432/storypilot
```

## Troubleshooting

### Database Connection Failed
```bash
# Check PostgreSQL is running
docker compose ps postgres
docker compose logs postgres
```

### Redis Connection Failed
```bash
docker compose ps redis
docker compose exec redis redis-cli ping
```

### Ollama Not Responding
```bash
# Check Ollama status
curl http://localhost:11434/api/tags

# Pull models manually
docker compose exec ollama ollama pull llama3
```

### Worker Not Processing Jobs
```bash
# Check worker logs
npm run worker:dev
# Or in Docker
docker compose logs worker
```

### Video Render Fails
```bash
# Verify FFmpeg is installed
ffmpeg -version

# Check temp directory permissions
mkdir -p /tmp/storypilot
```

## Next Steps

1. Read [LITE-MODE.md](./LITE-MODE.md) if on a modest PC
2. Connect your YouTube/TikTok accounts in Settings
2. Create your first story from the Trends page
3. Review and approve content in the Review dashboard
4. Set up automation workflows
5. Schedule content in the Calendar
6. Monitor growth in Analytics & Monetization
