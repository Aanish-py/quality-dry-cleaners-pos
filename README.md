# Quality Dry Cleaners POS

Production-ready, offline-capable multi-device Point-of-Sale web application for **Quality Dry Cleaners** (Sangli, Maharashtra, India).

## Features
- **Multi-Device Responsive POS**: Phone (`<640px` slide-up bill drawer), Tablet (`640–1099px` rail + side panel), Laptop (`>=1100px` sidebar + live bill panel).
- **3-Language UI**: Instant switching between **English**, **Marathi (`मराठी`)**, and **Hindi (`हिंदी`)**.
- **Billing & Catalog**: 6 services × 26 garments (156 prices), long-press Qty/Rate editor, custom items, express surcharge, discount, optional GST (integer paise math), ready-by date, advance/partial payments (`Cash`, `UPI`, `Card`), edit & soft-cancel bills with audit trail.
- **Labels & Orders**: Automatic service-based tagging checklist, Active / History / Overdue / Cancelled views, customer directory with phone autocomplete & dues view, unclaimed-order reminders, WhatsApp (`wa.me` + Cloud API adapter) and Email sharing.
- **Printing & QR**: 58mm thermal, 80mm thermal, A4 GST invoice, and per-item label stickers with QR codes.
- **Offline PWA**: IndexedDB (Dexie) local cache + outbox queue with automatic idempotent sync on reconnect.
- **Reports, Backups & RBAC**: Daily/weekly/monthly reports (CSV & PDF), JSON/CSV backup & restore, Owner/Manager/Staff permissions + 4–6 digit counter PIN switching.

---

## Quick Start (Under 10 Minutes)

### Prerequisites
- **Node.js** `20+` (tested on Node `24.x`)
- **Docker** (for PostgreSQL) or any PostgreSQL 16 / Neon / Supabase connection URL

### 1. Clone & Configure Environment
```bash
cp .env.example .env
```
Update `SESSION_SECRET` in `.env` with a random 32+ character string (for example `openssl rand -hex 32`).

### 2. Start PostgreSQL
```bash
docker compose up -d postgres
```

### 3. Install, Migrate & Seed
```bash
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
```

### 4. Run the App
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Demo Accounts (Local / Demo Only)
> **Security Note:** Change passwords/PINs or remove demo accounts before going live.

| Role | Email | Password | Counter PIN |
|---|---|---|---|
| Owner | `owner@qualitydrycleaners.in` | `Owner@1234` | `1111` |
| Manager | `manager@qualitydrycleaners.in` | `Manager@1234` | `3333` |
| Staff | `staff@qualitydrycleaners.in` | `Staff@1234` | `2222` |

---

## Useful Commands
- `npm run lint` — ESLint checks
- `npm run typecheck` — TypeScript strict check (`tsc --noEmit`)
- `npm test` — Vitest unit & DB integration tests
- `npm run test:e2e` — Playwright end-to-end tests
- `npm run build` — Production Next.js build
- `docker compose up -d` — Run full stack (`postgres` + `app`) in Docker

## Documentation
- [User Guide (English / मराठी / हिंदी)](USER_GUIDE.md)
- [Deployment Guide (Vercel + Neon & VPS)](DEPLOYMENT.md)
- [Backup & Restore Guide](BACKUP_RESTORE.md)
- [Feature Specification](docs/FEATURES.md)
- [Architecture, Schema & APIs](docs/ARCHITECTURE.md)
- [Decisions](docs/DECISIONS.md)
- [Changelog](CHANGELOG.md)
