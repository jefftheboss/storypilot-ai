# Deploy Without Neon or Upstash (MTN / blocked sites)

If **neon.tech** or **upstash.com** won't load on your network (common on MTN, some ISPs, or corporate WiFi), use **Railway only**. Everything is created inside one website: [railway.app](https://railway.app).

You already have GitHub working: https://github.com/jefftheboss/storypilot-ai

---

## What you need (only 2 websites)

| Site | Purpose |
|------|---------|
| [railway.app](https://railway.app) | App, worker, database, Redis, storage |
| [github.com](https://github.com) | Already done ✅ |

No Neon. No Upstash. No Cloudflare (optional later).

---

## Step 1 — Fix site not loading (try these first)

If **any** site won't open but other sites work:

1. **Change DNS** on your phone/PC to Cloudflare DNS:
   - `1.1.1.1` and `1.0.0.1`
   - Or Google: `8.8.8.8` and `8.8.4.4`
2. **Try a different browser** (Chrome → Edge, or Firefox)
3. **Try MTN mobile data** instead of WiFi (or the opposite)
4. **Disable VPN** if you have one on (sometimes VPN blocks signup pages)
5. **Try incognito / private window**
6. Open direct links:
   - Railway: https://railway.app/login
   - Neon alt: https://console.neon.tech (if you still want Neon later)

---

## Step 2 — Create Railway project

1. Open https://railway.app → **Login with GitHub**
2. **New Project** → **Deploy from GitHub repo**
3. Select **jefftheboss/storypilot-ai**
4. Railway creates a service from your repo

---

## Step 3 — Add PostgreSQL (inside Railway)

Your project should already show one box (your GitHub app). You will add two more boxes: **PostgreSQL** and **Redis**.

### 3.1 Create the database

1. Open your project at [railway.app/dashboard](https://railway.app/dashboard)
2. Click the **+ New** button (top right of the project canvas, or **Create** in the sidebar)
3. Select **Database**
4. Click **PostgreSQL** (elephant icon)
5. Railway creates a new service card named something like **Postgres** or **PostgreSQL**

### 3.2 Wait until it is ready

- Click the Postgres card
- Top status should show **Active** (green) — usually 30–60 seconds
- If it says **Deploying**, wait until it finishes

### 3.3 Find the connection string

1. Click the **PostgreSQL** service card
2. Open the **Variables** tab (or **Connect** tab on some Railway layouts)
3. Look for **`DATABASE_URL`** — it looks like:
   ```
   postgresql://postgres:XXXX@containers-us-west-xxx.railway.app:5432/railway
   ```
4. Click the **copy** icon next to it — save in Notepad for now (you will link it in Step 5)

You never visit Neon. Railway hosts Postgres for you.

### What you should see on the canvas

```
┌─────────────────┐   ┌─────────────────┐
│  storypilot-ai  │   │   PostgreSQL    │  ← you just added this
│  (from GitHub)  │   │   (database)    │
└─────────────────┘   └─────────────────┘
```

---

## Step 4 — Add Redis (inside Railway)

Background jobs (story generation, video render queue) need Redis.

### 4.1 Create Redis

1. In the **same project**, click **+ New** again
2. **Database** → **Redis**
3. Wait until status is **Active**

### 4.2 Copy Redis URL

1. Click the **Redis** service card
2. **Variables** tab
3. Copy **`REDIS_URL`** — looks like:
   ```
   redis://default:password@redis.railway.internal:6379
   ```
   or
   ```
   redis://default:password@containers-us-west-xxx.railway.app:6379
   ```

Our app supports both `redis://` and `rediss://`.

### Canvas now looks like

```
┌─────────────────┐   ┌─────────────────┐   ┌─────────────────┐
│  storypilot-ai  │   │   PostgreSQL    │   │      Redis      │
│  (web app)      │   │                 │   │                 │
└─────────────────┘   └─────────────────┘   └─────────────────┘
```

---

## Step 5 — Configure the web app service

Click the **storypilot-ai** card (the one from GitHub — not Postgres, not Redis).

### 5.1 Set the Dockerfile

1. Click **storypilot-ai** service
2. Go to **Settings** tab
3. Scroll to **Build** section
4. Set **Dockerfile Path** to: `Dockerfile`
5. If you see **Root Directory**, leave it empty or `/`
6. Click **Save** if there is a save button (Railway often auto-saves)

Railway will rebuild. First build takes **3–8 minutes**.

### 5.2 Generate a public URL

1. Still on **storypilot-ai** → **Settings**
2. Find **Networking** or **Public Networking**
3. Click **Generate Domain**
4. Railway gives you a URL like:
   ```
   https://storypilot-ai-production-a1b2.up.railway.app
   ```
5. **Copy this URL** — you need it for `NEXTAUTH_URL`

Test: open that URL in your phone browser. You may see an error until env vars are set — that is normal.

### 5.3 Add environment variables

1. Click **storypilot-ai** service
2. Open **Variables** tab
3. Click **+ New Variable** or **Raw Editor**

**Best method — Variable References (recommended):**

For `DATABASE_URL`:
1. Click **+ New Variable**
2. Name: `DATABASE_URL`
3. Instead of typing a value, click **Add Reference** (or the link icon)
4. Select service: **PostgreSQL**
5. Select variable: `DATABASE_URL`
6. Save

Repeat for `REDIS_URL` → reference **Redis** service → `REDIS_URL`

**Add these manually (type the values yourself):**

| Variable name | Value | Notes |
|---------------|-------|-------|
| `NODE_ENV` | `production` | Required |
| `NEXTAUTH_URL` | `https://your-domain.up.railway.app` | Exact URL from step 5.2, **no** trailing `/` |
| `NEXTAUTH_SECRET` | *(see below)* | Random 32+ character string |
| `WORKER_CONCURRENCY` | `2` | Keeps worker light |
| `STORYPILOT_MODE` | `cloud` | Optional label |

**Generate NEXTAUTH_SECRET** on your PC (PowerShell):

```powershell
& "C:\Program Files\nodejs\node.exe" -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the output and paste as `NEXTAUTH_SECRET`.

**Storage placeholders (OK for first launch):**

| Variable name | Value |
|---------------|-------|
| `MINIO_ENDPOINT` | `localhost` |
| `MINIO_PORT` | `9000` |
| `MINIO_USE_SSL` | `false` |
| `MINIO_ACCESS_KEY` | `storypilot` |
| `MINIO_SECRET_KEY` | `storypilot_secret_key` |
| `MINIO_BUCKET` | `storypilot-assets` |
| `MINIO_PUBLIC_URL` | Same as your `NEXTAUTH_URL` |

**Optional — leave empty for now:**

| Variable name | Value |
|---------------|-------|
| `OLLAMA_BASE_URL` | *(empty)* |
| `GOOGLE_CLIENT_ID` | *(empty)* |
| `GOOGLE_CLIENT_SECRET` | *(empty)* |

### 5.4 Redeploy after variables

After saving variables, Railway usually redeploys automatically.

1. Go to **Deployments** tab on storypilot-ai
2. Wait for latest deploy to show **Success** / green checkmark
3. If it failed, click the deploy → **View Logs** and check for missing env vars

### 5.5 Quick health check

Open in browser:
```
https://YOUR-DOMAIN.up.railway.app/api/health
```

You should see JSON like:
```json
{"status":"ok","database":"connected"}
```

If `"database":"disconnected"`, check that `DATABASE_URL` reference is correct.

---

## Step 6 — Add worker service

The web app shows the UI. The **worker** runs background jobs (queues). You need both.

### 6.1 Create second service from same repo

1. In your Railway project, click **+ New**
2. Select **GitHub Repo** (not Empty Service)
3. Choose **jefftheboss/storypilot-ai** again
4. Railway adds a second service — it may be named `storypilot-ai` with a suffix

Rename it (optional): Settings → **Service Name** → `storypilot-worker`

### 6.2 Point to worker Dockerfile

1. Click the **worker** service (the new one)
2. **Settings** → **Build**
3. **Dockerfile Path:** `Dockerfile.worker`
4. Save

### 6.3 Worker variables (copy from web app)

Open **Variables** on the worker service. Add the **same variables** as the web app:

| Variable | How to set |
|----------|------------|
| `DATABASE_URL` | Reference → PostgreSQL → `DATABASE_URL` |
| `REDIS_URL` | Reference → Redis → `REDIS_URL` |
| `NODE_ENV` | `production` |
| `NEXTAUTH_SECRET` | Same value as web app |
| `WORKER_CONCURRENCY` | `2` |
| All `MINIO_*` vars | Same as web app |

Worker does **NOT** need:
- `NEXTAUTH_URL` (optional but harmless)
- Public domain / Generate Domain

### 6.4 Verify worker is running

1. Worker service → **Deployments** → should show **Success**
2. **Logs** tab — you should see lines like:
   ```
   All workers started
   Redis connected
   ```

If Redis connection fails, double-check `REDIS_URL` reference on the worker.

### Final project layout

```
Project: storypilot-ai
├── storypilot-ai (web)     → Dockerfile, public URL
├── storypilot-worker       → Dockerfile.worker, no public URL
├── PostgreSQL              → DATABASE_URL
└── Redis                   → REDIS_URL
```

---

## Step 7 — Initialize database

Railway Postgres starts empty. You must create tables and demo users.

### 7.1 Open Railway Shell

**Option A — Railway website (easiest):**

1. Click **storypilot-ai** (web app service, not worker)
2. Click **Shell** tab (top menu, next to Logs)
3. A terminal opens inside the running container

**Option B — If Shell tab is missing:**

Use Deployments → latest deploy must be **Active** first. Shell only works when container is running.

### 7.2 Run database commands

In the Shell, run these **one at a time**:

```bash
npx prisma db push
```

Wait until you see: `Your database is now in sync with your Prisma schema`

Then:

```bash
npm run db:seed
```

Wait until you see:
```
Seed complete!
Demo:  demo@storypilot.ai / demo123!
```

### 7.3 If Shell commands fail

| Error | Fix |
|-------|-----|
| `Can't reach database` | Check `DATABASE_URL` on web service |
| `prisma not found` | Run from web app container (has full build), not Postgres card |
| `command not found` | Wait for deploy to finish; retry Shell |

---

## Step 8 — Open on phone or laptop

Open your Railway URL in any browser:

- Phone (MTN data): paste the `https://....up.railway.app` link
- Add to home screen for app-like access

Login: `demo@storypilot.ai` / `demo123!`

---

## If Railway also won't load

| Option | What to do |
|--------|------------|
| **Render.com** | https://render.com — import GitHub repo, use `render.yaml` |
| **DNS fix** | Set DNS to 1.1.1.1 on your device |
| **Hotspot** | Share phone MTN data to laptop |
| **Different time** | Some routes improve off-peak |

---

## Cost on Railway

- $5 free credit per month (new accounts)
- Postgres + Redis + 2 services usually fit in free credit for testing
- No separate Neon/Upstash accounts needed

---

## Summary

```
❌ neon.tech     — skip, use Railway Postgres
❌ upstash.com   — skip, use Railway Redis  
✅ railway.app   — everything in one place
✅ github.com    — already connected
```

Your PC stays off. Open Railway URL from any device on MTN.
