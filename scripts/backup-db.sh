#!/usr/bin/env bash
set -euo pipefail

# Daily PostgreSQL backup script for Quality Dry Cleaners POS
# Schedule via cron: 0 2 * * * /path/to/scripts/backup-db.sh >> /var/log/qdc-backup.log 2>&1

BACKUP_DIR="${BACKUP_DIR:-./backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"
TIMESTAMP="$(date -u +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/qdc_pos_${TIMESTAMP}.sql.gz"

mkdir -p "${BACKUP_DIR}"

if [ -n "${DATABASE_URL:-}" ]; then
  pg_dump "${DATABASE_URL}" --no-owner --no-acl | gzip > "${OUT_FILE}"
else
  docker exec qdc-postgres pg_dump -U qdc -d qdc_pos --no-owner --no-acl | gzip > "${OUT_FILE}"
fi

echo "[$(date -u +%Y-%m-%dT%H:%M:%SZ)] Backup created: ${OUT_FILE}"

# Prune backups older than RETENTION_DAYS
find "${BACKUP_DIR}" -name "qdc_pos_*.sql.gz" -type f -mtime +"${RETENTION_DAYS}" -delete
