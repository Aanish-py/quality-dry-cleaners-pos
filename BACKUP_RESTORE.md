# Backup & Restore Guide

Keeping regular backups protects bill history, customer balances, and pricing.

---

## 1. Automated Daily Database Backups

### Linux / macOS / VPS (`scripts/backup-db.sh`)
Creates compressed `pg_dump` archives in `./backups/qdc_pos_YYYYMMDD_HHMMSS.sql.gz` and deletes backups older than 30 days (`RETENTION_DAYS`).
```bash
chmod +x scripts/backup-db.sh
./scripts/backup-db.sh
```

### Windows (`scripts/backup-db.ps1`)
Schedule via **Windows Task Scheduler** daily:
```powershell
powershell.exe -ExecutionPolicy Bypass -File .\scripts\backup-db.ps1 -BackupDir .\backups -RetentionDays 30
```

---

## 2. Manual In-App Backups (Owner / Manager)
1. Open **Settings → Data**.
2. Click **Export backup** to copy or download a full JSON snapshot (`qdc-backup-YYYY-MM-DD.json`) containing shop settings, catalog, counters, orders, payments, and label checklists.
3. Click **Export CSV** (`qdc-backup-YYYY-MM-DD.csv`) for spreadsheet / accounting review.

---

## 3. Restoring a Backup

### Option A: In-App JSON Restore (Owner Only)
> **Warning:** Restoring a JSON snapshot replaces current shop orders, payments, and label checklists inside a database transaction.

1. Sign in as **Owner**.
2. Go to **Settings → Data → Import backup**.
3. Paste the contents of `qdc-backup-YYYY-MM-DD.json`.
4. Click **Load backup**. The server validates the snapshot schema, restores orders/payments/labels/settings transactionally, and writes an `audit_log` entry.

### Option B: PostgreSQL `pg_dump` Restore (Full Disaster Recovery)
For `.sql.gz` backups created by `scripts/backup-db.sh`:
```bash
gunzip -c backups/qdc_pos_20261221_020000.sql.gz | psql "$DATABASE_URL"
```
Or with Docker Compose:
```bash
gunzip -c backups/qdc_pos_20261221_020000.sql.gz | docker exec -i qdc-postgres psql -U qdc -d qdc_pos
```
After restoring, verify `GET /api/v1/health` returns `{"ok":true}` and sign in to confirm the latest bill number and totals.
