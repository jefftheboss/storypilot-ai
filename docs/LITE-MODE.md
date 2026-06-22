# StoryPilot AI — Lite Mode

Lite mode runs the **app + worker on your machine** with only **PostgreSQL, Redis, and MinIO** in Docker. No GPU, no Ollama container, no Stable Diffusion, no TTS stack, no Prometheus/Grafana.

Designed for modest PCs: **4-core CPU, 8 GB RAM** (Docker infra uses ~1–2 GB; app + worker ~2 GB).

## What works without AI

| Feature | Lite mode behavior |
|---------|-------------------|
| Login, dashboard, settings | Full |
| Trends (Google/Reddit APIs) | Full (where configured) |
| Content calendar & workflows | Full |
| Human review queue | Full |
| Analytics UI | Full (demo/seed data) |
| Story generation | Requires Ollama (local install or `ai` profile) |
| AI content review | Requires Ollama |
| Image generation | Placeholder PNG if Stable Diffusion unavailable |
| Voice generation | Silent WAV placeholder if TTS unavailable |
| Video render | Requires **FFmpeg only** (no GPU) |

## AI fallbacks (already in code)

- **`src/services/ai/ollama.ts`** — tries primary model (`llama3`), then fallback (`mistral`). If Ollama is down, calls throw; workers surface errors in the UI.
- **`src/services/media/image-generator.ts`** — on SD failure, uploads a minimal placeholder PNG to MinIO.
- **`src/services/media/voice-generator.ts`** — Coqui → Piper → silent WAV placeholder.

There is **no mock story text** in lite mode today. For zero-AI UI testing, use seeded stories in the database or install [Ollama for Windows](https://ollama.com) (~4 GB disk for models) without Docker:

```powershell
ollama pull llama3
# Set in .env: OLLAMA_BASE_URL=http://localhost:11434
```

## RAM estimates

| Mode | Typical RAM |
|------|-------------|
| **Lite** (postgres + redis + minio + app + worker) | ~4 GB |
| **Lite + local Ollama** | ~8 GB |
| **Full** (all Docker AI + monitoring) | ~16–32 GB |

## Quick start (Windows)

```powershell
cd C:\Users\HP\storypilot-ai
.\scripts\setup-windows.ps1
```

Then in two terminals:

```powershell
& "C:\Program Files\nodejs\npm.cmd" run dev:lite
& "C:\Program Files\nodejs\npm.cmd" run worker:lite
```

## Docker options

**Standalone lite file** (simplest):

```bash
docker compose -f docker-compose.lite.yml up -d
```

**Main compose with profiles**:

```bash
# Infrastructure only
docker compose --profile lite up -d

# Add AI services (heavy)
docker compose --profile lite --profile ai up -d

# Full production containers
docker compose --profile lite --profile ai --profile monitoring --profile app up -d
```

## Environment

Copy `.env.lite.example` to `.env`:

- `STORYPILOT_MODE=lite` — informational flag
- `WORKER_CONCURRENCY=1` — one job at a time (lighter CPU/RAM)
- AI URLs commented out until you need them

## FFmpeg (video render)

Lite mode can render videos if FFmpeg is on PATH or set explicitly:

```powershell
winget install Gyan.FFmpeg
# Then in .env:
# FFMPEG_PATH=C:\path\to\ffmpeg.exe
```

Video rendering does **not** require GPU or Docker AI services.

## Upgrading to full mode

1. Install Docker Desktop and ensure WSL2 has enough RAM (Settings → Resources).
2. `docker compose --profile lite --profile ai up -d`
3. `docker compose exec ollama ollama pull llama3`
4. Copy `.env.example` AI URLs into `.env` and set `WORKER_CONCURRENCY=3` or `5`.

See [SETUP.md](./SETUP.md) for full installation steps.
