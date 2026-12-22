# Deployment Guide

You can deploy **Quality Dry Cleaners POS** to **Cloudflare Workers + Neon** (recommended ₹0 commercial setup via `@opennextjs/cloudflare`), **Vercel + Neon** (serverless), or **any Linux VPS** (Docker Compose + reverse proxy with HTTPS).

---

## Option A: Cloudflare Workers + Neon (Recommended ₹0 Commercial Setup)

### 1. Provision PostgreSQL on Neon
1. Link or create a Neon project (`neon init` or [neon.tech](https://neon.tech)).
2. Push schema and seed data once:
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```
   Immediately sign in and change the seeded Owner/Manager/Staff passwords and PINs.

### 2. Configure Secrets & Deploy via Wrangler or Cloudflare Git Integration
1. **Option 1 — Git Deploy on Cloudflare Dashboard**:
   - In Cloudflare Dashboard → **Workers & Pages → Create → Workers → Connect to Git** → select your GitHub repo.
   - **Build command**: `npx prisma generate && npm run cf:build`
   - **Deploy command**: `npx wrangler deploy`
   - Add **Secrets / Variables** in Worker Settings:
     - `DATABASE_URL`: your Neon pooled connection string (`?sslmode=require`)
     - `SESSION_SECRET`: 64-char hex secret (`openssl rand -hex 32`)
     - `NEXT_PUBLIC_APP_URL`: `https://quality-dry-cleaners-pos.<your-subdomain>.workers.dev`
2. **Option 2 — Direct CLI Deploy**:
   ```bash
   npx wrangler login
   npx wrangler secret put DATABASE_URL
   npx wrangler secret put SESSION_SECRET
   npx prisma generate
   npm run cf:deploy
   ```
3. Once live, verify `https://<your-worker-url>/api/v1/health` returns `{"ok":true}`.

---

## Option B: Vercel + Neon (Serverless)

### 1. Provision PostgreSQL on Neon
1. Create a Neon project at [neon.tech](https://neon.tech) (select Mumbai `ap-south-1` region for lowest latency in Maharashtra).
2. Copy the pooled connection string (`DATABASE_URL`).

### 2. Run Initial Migrations & Seed
From your local machine (with `DATABASE_URL` pointing to Neon):
```bash
npx prisma migrate deploy
npm run db:seed
```
Immediately sign in and change the seeded Owner/Manager/Staff passwords and PINs.

### 3. Deploy to Vercel
1. Import the GitHub repository in [vercel.com](https://vercel.com).
2. Configure **Environment Variables** in Vercel Project Settings:
   - `DATABASE_URL`: Neon PostgreSQL connection string (`?sslmode=require`)
   - `SESSION_SECRET`: 64-char hex secret (`openssl rand -hex 32`)
   - `NEXT_PUBLIC_APP_URL`: `https://your-shop-domain.com`
   - *(Optional)* `WHATSAPP_CLOUD_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` if using Meta WhatsApp Cloud API.
3. Build command: `npx prisma generate && npm run build` (or default `npm run build` if `postinstall` is added; running `npx prisma generate && next build` is recommended in Vercel Build Command override).
4. Deploy and verify `https://your-shop-domain.com/api/v1/health` returns `{"ok":true}`.

---

## Option C: Self-Hosted VPS (Ubuntu + Docker Compose + Caddy HTTPS)

### 1. Prepare the Server
Install Docker Engine and Docker Compose plugin:
```bash
curl -fsSL https://get.docker.com | sh
```

### 2. Clone & Configure `.env`
```bash
git clone <your-repo-url> qdc-pos
cd qdc-pos
cp .env.example .env
```
Edit `.env`:
- Set a strong `SESSION_SECRET` (`openssl rand -hex 32`)
- Set `NEXT_PUBLIC_APP_URL=https://pos.qualitydrycleaners.in`

### 3. Start PostgreSQL & Run Migrations
```bash
docker compose up -d postgres
docker compose run --rm app npx prisma migrate deploy
docker compose run --rm app npx tsx prisma/seed.ts
```
*(If `tsx` is omitted from the production runner image, run `npx prisma migrate deploy` and `npm run db:seed` from your build/host machine against `DATABASE_URL` before `docker compose up -d`.)*

### 4. Start the App Container
```bash
docker compose up -d --build
```
The app listens on `127.0.0.1:3000`.

### 5. Enable HTTPS with Caddy (Automatic Let's Encrypt)
Install Caddy and configure `/etc/caddy/Caddyfile`:
```caddyfile
pos.qualitydrycleaners.in {
  reverse_proxy 127.0.0.1:3000
}
```
Reload Caddy:
```bash
sudo systemctl reload caddy
```
> HTTPS is required in production so `Secure` cookies and the PWA Service Worker (`sw.js`) activate on tablets and phones at the counter.

### 6. Schedule Daily Backups on VPS
Add a daily cron job at 02:00 AM IST:
```bash
crontab -e
```
Add:
```cron
0 2 * * * cd /path/to/qdc-pos && /bin/bash scripts/backup-db.sh >> /var/log/qdc-backup.log 2>&1
```
