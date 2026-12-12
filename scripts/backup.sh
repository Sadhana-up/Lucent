#!/usr/bin/env bash
#
# backup.sh — back up Lucent state: Postgres, user uploads, and (when present)
# the FastAPI artifacts volume.
#
# Works with the production compose stack (docker-compose.yml) and the
# local stack (docker-compose.local.yml), where Next.js runs on the host.
#
# Usage:
#   ./scripts/backup.sh
#   COMPOSE_FILE=docker-compose.local.yml ./scripts/backup.sh
#   RETENTION_DAYS=30 ./scripts/backup.sh
#
# Environment:
#   COMPOSE_FILE    compose file to use (default: docker-compose.yml)
#   BACKUP_DIR      destination directory (default: <repo>/backups)
#   RETENTION_DAYS  delete backups older than this many days (default: 14,
#                   set to 0 to disable pruning)
#   POSTGRES_USER / POSTGRES_DB  database credentials (defaults match compose)
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
POSTGRES_USER="${POSTGRES_USER:-lucent}"
POSTGRES_DB="${POSTGRES_DB:-lucent_db}"

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

log()  { printf '==> %s\n' "$*"; }
fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

command -v docker >/dev/null 2>&1 || fail "docker is not installed"
[[ -f "$COMPOSE_FILE" ]] || fail "compose file not found: $COMPOSE_FILE"

services="$(compose config --services 2>/dev/null || true)"
[[ -n "$services" ]] || fail "could not read services from $COMPOSE_FILE"

timestamp="$(date -u +%Y%m%dT%H%M%SZ)"
dest="$BACKUP_DIR/$timestamp"
mkdir -p "$dest"

cleanup() {
  rc=$?
  if [[ $rc -ne 0 && -d "$dest" ]]; then
    printf '==> Backup failed (exit %s); removing partial archive %s\n' "$rc" "$dest" >&2
    rm -rf "$dest"
  fi
}
trap cleanup EXIT

running_services="$(compose ps --status running --services 2>/dev/null || true)"
is_running() { printf '%s\n' "$running_services" | grep -qx "$1"; }

log "Backing up to $dest"

# ── 1. PostgreSQL ────────────────────────────────────────────────────────────
printf '%s\n' "$services" | grep -qx db || fail "no 'db' service in $COMPOSE_FILE"
is_running db || fail "database container is not running"
log "Dumping PostgreSQL database '$POSTGRES_DB'"
compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$dest/db.dump"

# ── 2. Uploads ───────────────────────────────────────────────────────────────
if printf '%s\n' "$services" | grep -qx nextjs; then
  is_running nextjs || fail "nextjs container is not running"
  log "Archiving uploads volume"
  compose exec -T nextjs tar -czf - -C /app uploads > "$dest/uploads.tar.gz"
elif [[ -d "$ROOT/uploads" ]]; then
  log "Archiving host uploads directory"
  tar -czf "$dest/uploads.tar.gz" -C "$ROOT" uploads
else
  log "No uploads found (skipping)"
fi

# ── 3. FastAPI artifacts (optional) ──────────────────────────────────────────
if printf '%s\n' "$services" | grep -qx fastapi && is_running fastapi; then
  if compose exec -T fastapi sh -c 'test -d /app/artifacts' >/dev/null 2>&1; then
    log "Archiving FastAPI artifacts"
    compose exec -T fastapi tar -czf - -C /app artifacts > "$dest/artifacts.tar.gz"
  fi
elif [[ -d "$ROOT/server/artifacts" ]]; then
  log "Archiving host artifacts directory"
  tar -czf "$dest/artifacts.tar.gz" -C "$ROOT/server" artifacts
fi

# ── 4. Manifest + checksums ──────────────────────────────────────────────────
{
  echo "created_at=$timestamp"
  echo "compose_file=$COMPOSE_FILE"
  echo "postgres_db=$POSTGRES_DB"
  echo "postgres_user=$POSTGRES_USER"
  echo "host=$(hostname 2>/dev/null || echo unknown)"
} > "$dest/manifest.txt"

if command -v sha256sum >/dev/null 2>&1; then
  ( cd "$dest" && sha256sum ./* > SHA256SUMS )
elif command -v shasum >/dev/null 2>&1; then
  ( cd "$dest" && shasum -a 256 ./* > SHA256SUMS )
fi

# ── 5. Retention ─────────────────────────────────────────────────────────────
if [[ "$RETENTION_DAYS" =~ ^[0-9]+$ ]] && [[ "$RETENTION_DAYS" -gt 0 ]]; then
  log "Pruning backups older than $RETENTION_DAYS days"
  find "$BACKUP_DIR" -mindepth 1 -maxdepth 1 -type d -mtime +"$RETENTION_DAYS" -print -exec rm -rf {} + 2>/dev/null || true
fi

log "Backup complete: $dest"
