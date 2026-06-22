# StoryPilot AI - Windows Setup Helper
# Run from PowerShell: .\scripts\setup-windows.ps1

$ErrorActionPreference = "Stop"

$NodeDir = "C:\Program Files\nodejs"
$Npm = Join-Path $NodeDir "npm.cmd"
$Npx = Join-Path $NodeDir "npx.cmd"
$Node = Join-Path $NodeDir "node.exe"
$ProjectRoot = Split-Path $PSScriptRoot -Parent

Write-Host "========================================" -ForegroundColor Cyan
Write-Host " StoryPilot AI - Windows Setup" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# --- 1. Fix PowerShell execution policy (optional but recommended) ---
$currentPolicy = Get-ExecutionPolicy -Scope CurrentUser
if ($currentPolicy -eq "Restricted" -or $currentPolicy -eq "Undefined") {
    Write-Host "[1/6] Setting execution policy to RemoteSigned (CurrentUser)..." -ForegroundColor Yellow
    Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser -Force
    Write-Host "      Done. npm/npx .ps1 scripts will now work." -ForegroundColor Green
} else {
    Write-Host "[1/6] Execution policy OK ($currentPolicy)" -ForegroundColor Green
}

# --- 2. Verify Node.js ---
Write-Host "[2/6] Checking Node.js..." -ForegroundColor Yellow
if (-not (Test-Path $Node)) {
    Write-Host "ERROR: Node.js not found at $NodeDir" -ForegroundColor Red
    Write-Host "Install from: https://nodejs.org/ (LTS 20+)" -ForegroundColor Red
    exit 1
}
$nodeVersion = & $Node --version
$npmVersion = & $Npm --version
Write-Host "      Node $nodeVersion, npm $npmVersion" -ForegroundColor Green

# --- 3. Check Docker ---
Write-Host "[3/6] Checking Docker..." -ForegroundColor Yellow
$dockerPath = Get-Command docker -ErrorAction SilentlyContinue
if (-not $dockerPath) {
    $dockerDesktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
    if (Test-Path $dockerDesktop) {
        Write-Host "      Docker Desktop installed but not in PATH." -ForegroundColor Yellow
        Write-Host "      Restart terminal after opening Docker Desktop once." -ForegroundColor Yellow
    } else {
        Write-Host "      Docker NOT installed." -ForegroundColor Red
        Write-Host ""
        Write-Host "      Install Docker Desktop for Windows:" -ForegroundColor Yellow
        Write-Host "      https://docs.docker.com/desktop/setup/install/windows-install/" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "      After install, restart PC, open Docker Desktop, then run:" -ForegroundColor Yellow
        Write-Host "      docker compose up -d postgres redis minio" -ForegroundColor White
        Write-Host ""
        Write-Host "      Without Docker you cannot run PostgreSQL/Redis/MinIO locally." -ForegroundColor Yellow
        Write-Host "      Use a free cloud DB (Neon, Supabase) and set DATABASE_URL in .env" -ForegroundColor Yellow
    }
} else {
    Write-Host "      Docker found: $($dockerPath.Source)" -ForegroundColor Green
}

# --- 4. Environment file ---
Write-Host "[4/6] Setting up .env..." -ForegroundColor Yellow
Set-Location $ProjectRoot
if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "      Created .env from .env.example" -ForegroundColor Green
    Write-Host "      Edit .env and set NEXTAUTH_SECRET (32+ random chars)" -ForegroundColor Yellow
} else {
    Write-Host "      .env already exists" -ForegroundColor Green
}

# --- 5. npm install (uses npm.cmd - bypasses npm.ps1 block) ---
Write-Host "[5/6] Installing npm dependencies (may take several minutes)..." -ForegroundColor Yellow
if (Test-Path "node_modules") {
    Write-Host "      node_modules exists; running npm install..." -ForegroundColor Gray
}
& $Npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Host "npm install had errors. Try:" -ForegroundColor Red
    Write-Host "  Remove-Item -Recurse -Force node_modules" -ForegroundColor White
    Write-Host "  Remove-Item -Force package-lock.json -ErrorAction SilentlyContinue" -ForegroundColor White
    Write-Host "  & `"$Npm`" install" -ForegroundColor White
    Write-Host "  (Exclude project folder from Windows Defender real-time scan if TAR errors persist)" -ForegroundColor Yellow
    exit 1
}
Write-Host "      Dependencies installed." -ForegroundColor Green

# --- 6. Prisma generate ---
Write-Host "[6/6] Generating Prisma client..." -ForegroundColor Yellow
& $Npx prisma generate
if ($LASTEXITCODE -ne 0) {
    Write-Host "      prisma generate failed (DB not required for this step usually)" -ForegroundColor Yellow
} else {
    Write-Host "      Prisma client generated." -ForegroundColor Green
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host " Setup complete (app deps)" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Next steps:" -ForegroundColor White
Write-Host ""
Write-Host "  A) With Docker Desktop:" -ForegroundColor Cyan
Write-Host "     docker compose up -d postgres redis minio" -ForegroundColor White
Write-Host "     & `"$Npx`" prisma db push" -ForegroundColor White
Write-Host "     & `"$Npm`" run db:seed" -ForegroundColor White
Write-Host ""
Write-Host "  B) Without Docker (cloud PostgreSQL):" -ForegroundColor Cyan
Write-Host "     Set DATABASE_URL in .env (e.g. Neon.tech free tier)" -ForegroundColor White
Write-Host "     & `"$Npx`" prisma db push" -ForegroundColor White
Write-Host ""
Write-Host "  Start the app (two terminals):" -ForegroundColor Cyan
Write-Host "     & `"$Npm`" run dev" -ForegroundColor White
Write-Host "     & `"$Npm`" run worker:dev" -ForegroundColor White
Write-Host ""
Write-Host "  Open: http://localhost:3000" -ForegroundColor Cyan
Write-Host "  Demo login: demo@storypilot.ai / demo123!" -ForegroundColor Gray
Write-Host ""
