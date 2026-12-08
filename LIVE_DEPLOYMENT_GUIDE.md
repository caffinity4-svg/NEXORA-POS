# NEXORA POS — Live Production Deployment & Maintenance Guide

## 1. Verified Production Builds
- **Web App (`apps/web`)**: `pnpm exec next build` — 25 routes compiled & verified (exit code 0)
- **API Backend (`apps/api`)**: `pnpm exec nest build` — compiled & verified (exit code 0)
- **Health Check Endpoint**: `GET /api/health` -> `200 OK`

## 2. Environment Setup
1. Copy `apps/web/.env.example` to `apps/web/.env.local` (or set in Vercel / VPS environment):
   ```env
   NEXT_PUBLIC_API_URL=https://api.yourdomain.com
   NEXT_PUBLIC_APP_NAME=NEXORA POS
   NEXT_PUBLIC_APP_ENV=production
   ```
2. Copy `apps/api/.env.example` to `apps/api/.env` and configure `DATABASE_URL` (PostgreSQL), `REDIS_URL`, and `JWT_SECRET`.

## 3. Starting in Production (VPS / Windows Server)
Run the included `start-production.ps1` script or:
```powershell
cd apps/web
pnpm exec next build
pnpm exec next start -p 3000
```

## 4. SSL & Hardware Maintenance Checklist
- **HTTPS / SSL**: Required for Web Serial Cash Drawer/Printer (`serial=(self)` enabled in `next.config.mjs`) and offline IndexedDB/PWA sync.
- **Uptime Monitoring**: Monitor `https://yourdomain.com/api/health`.
- **Database Backups**: Schedule daily `pg_dump` backups if running PostgreSQL.
