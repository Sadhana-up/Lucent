#!/usr/bin/env bash
#
# restore.sh — restore Postgres, uploads, and artifacts from a backup created
# by scripts/backup.sh.
#
# Usage:
#   ./scripts/restore.sh backups/20260101T000000Z
#   RESTORE_YES=1 ./scripts/restore.sh backups/20260101T000000Z
#
# This is destructive: the current database objects and uploads are replaced.
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"
POSTGRES_USER="${POSTGRES_USER:-lucent}"
POSTGRES_DB="${POSTGRES_DB:-lucent_db}"
RESTORE_YES="${RESTORE_YES:-0}"

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }

log()  { printf '==> %s\n' "$*"; }
fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

backup_dir="${1:-}"
[[ -n "$backup_dir" ]] || fail "usage: $0 <backup-directory>"
[[ -d "$backup_dir" ]] || fail "backup directory not found: $backup_dir"
backup_dir="$(cd "$backup_dir" && pwd)"

command -v docker >/dev/null 2>&1 || fail "docker is not installed"
[[ -f "$COMPOSE_FILE" ]] || fail "compose file not found: $COMPOSE_FILE"
[[ -f "$backup_dir/db.dump" ]] || fail "missing $backup_dir/db.dump"

services="$(compose config --services 2>/dev/null || true)"
running_services="$(compose ps --status running --services 2>/dev/null || true)"
has_service() { printf '%s\n' "$services" | grep -qx "$1"; }
is_running() { printf '%s\n' "$running_services" | grep -qx "$1"; }

# Verify integrity when checksums are available.
if [[ -f "$backup_dir/SHA256SUMS" ]]; then
  log "Verifying checksums"
  if command -v sha256sum >/dev/null 2>&1; then
    ( cd "$backup_dir" && sha256sum -c SHA256SUMS >/dev/null )
  elif command -v shasum >/dev/null 2>&1; then
    ( cd "$backup_dir" && shasum -a 256 -c SHA256SUMS >/dev/null )
  fi
fi

if [[ "$RESTORE_YES" != "1" ]]; then
  printf 'This will overwrite the current database and uploads with %s.\n' "$backup_dir"
  read -r -p "Type 'yes' to continue: " answer
  [[ "$answer" == "yes" ]] || fail "aborted"
fi

# ── 1. Uploads ───────────────────────────────────────────────────────────────
if [[ -f "$backup_dir/uploads.tar.gz" ]]; then
  if has_service nextjs; then
    is_running nextjs || fail "nextjs container must be running to restore uploads"
    log "Restoring uploads volume"
    compose exec -T nextjs sh -c 'find /app/uploads -mindepth 1 -maxdepth 1 -exec rm -rf {} +'
    compose exec -T nextjs tar -xzf - -C /app < "$backup_dir/uploads.tar.gz"
  elif [[ -d "$ROOT/uploads" ]]; then
    log "Restoring host uploads directory"
    rm -rf "$ROOT/uploads"
    tar -xzf "$backup_dir/uploads.tar.gz" -C "$ROOT"
  fi
fi

# ── 2. Artifacts ─────────────────────────────────────────────────────────────
if [[ -f "$backup_dir/artifacts.tar.gz" ]]; then
  if has_service fastapi && is_running fastapi; then
    log "Restoring FastAPI artifacts"
    compose exec -T fastapi sh -c 'find /app/artifacts -mindepth 1 -maxdepth 1 -exec rm -rf {} +'
    compose exec -T fastapi tar -xzf - -C /app < "$backup_dir/artifacts.tar.gz"
  elif [[ -d "$ROOT/server/artifacts" ]]; then
    log "Restoring host artifacts directory"
    rm -rf "$ROOT/server/artifacts"
    tar -xzf "$backup_dir/artifacts.tar.gz" -C "$ROOT/server"
  fi
fi

# ── 3. Database ──────────────────────────────────────────────────────────────
has_service db || fail "no 'db' service in $COMPOSE_FILE"
is_running db || fail "database container is not running"

# Quiesce app services so they release database connections during the restore.
stop_services=()
for svc in nextjs fastapi; do
  if has_service "$svc" && is_running "$svc"; then
    stop_services+=("$svc")
  fi
done

if [[ ${#stop_services[@]} -gt 0 ]]; then
  log "Stopping app services: ${stop_services[*]}"
  compose stop "${stop_services[@]}" >/dev/null
fi

restore_db() {
  log "Restoring PostgreSQL database '$POSTGRES_DB'"
  compose exec -T db pg_restore \
    -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
    --clean --if-exists --no-owner --no-privileges \
    < "$backup_dir/db.dump"
}

if ! restore_db; then
  if [[ ${#stop_services[@]} -gt 0 ]]; then
    log "Restarting app services after failed restore"
    compose start "${stop_services[@]}" >/dev/null
  fi
  fail "database restore failed"
fi

if [[ ${#stop_services[@]} -gt 0 ]]; then
  log "Starting app services: ${stop_services[*]}"
  compose start "${stop_services[@]}" >/dev/null
fi

log "Restore complete from $backup_dir"
