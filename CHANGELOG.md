# Changelog

## [0.1.0] — 2026-12-21

### Added
- **Phase 0**: Reference prototype archived at `reference/ui.html`; complete feature, architecture, schema, API, and decision documentation (`docs/FEATURES.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`).
- **Phase 1**: Next.js App Router + TypeScript strict scaffold, 17-table PostgreSQL Prisma schema & initial migration, seed script (Quality Dry Cleaners Sangli, 26 garments × 6 services, sample orders, demo accounts), `bcryptjs` password & 4–6 digit PIN auth, sliding-window rate limiting, CSRF/security headers, Docker Compose, and GitHub Actions CI.
- **Phase 2**: Pixel-exact UI port for phone (`<640px`), tablet (`640–1099px`), and laptop (`>=1100px`) across English, Marathi, and Hindi, wired to live `/api/v1/*` endpoints for Billing, Orders, Labels, Dashboard, and Settings, plus keyboard shortcuts (`F2`, `/`, `Enter`).
- **Phase 3**: Advance & partial payments with ledger history, bill editing & Owner/Manager soft-cancellation with mandatory reasons, customer directory with phone autocomplete & dues view, Settings catalog CRUD (`en`/`mr`/`hi`, reorder, hide/show), and paginated audit log viewer.
- **Phase 4**: IndexedDB (Dexie) offline store & idempotent outbox sync (`/api/v1/sync`) with temporary `OFF-XXXX` bill reconciliation, PWA manifest & service worker (`public/sw.js`), and 58mm/80mm thermal, A4 GST invoice, and per-item label sticker printing with QR codes.
- **Phase 5**: Daily/weekly/monthly reports (`/api/v1/reports`) with CSV & PDF exports, server-backed JSON/CSV backup export & Owner transactional restore, daily PostgreSQL backup scripts (`scripts/backup-db.sh`, `scripts/backup-db.ps1`), overdue/unclaimed reminders, and pluggable WhatsApp adapter (`wa.me` + Meta Cloud API).
- **Phase 6**: Database concurrency/isolation/idempotency integration tests, accessibility touch-target & label polish, and user/deployment/backup documentation (`README.md`, `DEPLOYMENT.md`, `BACKUP_RESTORE.md`, `USER_GUIDE.md`, `CHANGELOG.md`).
