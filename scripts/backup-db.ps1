param(
  [string]$BackupDir = $(if ($env:BACKUP_DIR) { $env:BACKUP_DIR } else { ".\backups" }),
  [int]$RetentionDays = 30
)

$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $BackupDir | Out-Null

$timestamp = (Get-Date).ToUniversalTime().ToString("yyyyMMdd_HHmmss")
$outFile = Join-Path $BackupDir "qdc_pos_$timestamp.sql"

$pgDump = Get-Command pg_dump -ErrorAction SilentlyContinue
if (-not $pgDump) {
  $localPgDump = Join-Path $env:LOCALAPPDATA "qdc-postgres\pgsql\bin\pg_dump.exe"
  if (Test-Path $localPgDump) {
    $pgDump = $localPgDump
  }
}

if ($pgDump) {
  $dbUrl = if ($env:DATABASE_URL) { $env:DATABASE_URL } else { "postgresql://qdc:qdc_dev_password@localhost:5432/qdc_pos" }
  & $pgDump $dbUrl --no-owner --no-acl -f $outFile
} else {
  docker exec qdc-postgres pg_dump -U qdc -d qdc_pos --no-owner --no-acl > $outFile
}

Write-Output "Backup created: $outFile"

$cutoff = (Get-Date).AddDays(-$RetentionDays)
Get-ChildItem $BackupDir -Filter "qdc_pos_*.sql*" | Where-Object { $_.LastWriteTime -lt $cutoff } | Remove-Item -Force
