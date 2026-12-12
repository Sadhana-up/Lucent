#!/usr/bin/env bash
#
# verify-uploads-volume.sh — confirm that user uploads are stored on a
# persistent Docker volume rather than the container's writable layer.
#
# Usage:
#   ./scripts/verify-uploads-volume.sh          # inspect the mount only
#   ./scripts/verify-uploads-volume.sh --deep   # also recreate the container
#                                               # and prove a file survives
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMPOSE_FILE="${COMPOSE_FILE:-docker-compose.yml}"

compose() { docker compose -f "$COMPOSE_FILE" "$@"; }
log()  { printf '==> %s\n' "$*"; }
fail() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

command -v docker >/dev/null 2>&1 || fail "docker is not installed"
[[ -f "$COMPOSE_FILE" ]] || fail "compose file not found: $COMPOSE_FILE"

services="$(compose config --services 2>/dev/null || true)"
has_service() { printf '%s\n' "$services" | grep -qx "$1"; }
nextjs_running() { compose ps --status running --services 2>/dev/null | grep -qx nextjs; }

# Local mode: Next.js runs on the host, so uploads live in ./uploads.
if ! has_service nextjs; then
  log "nextjs service is not in $COMPOSE_FILE (local mode)"
  if [[ -d "$ROOT/uploads" ]]; then
    log "Host uploads directory persists at $ROOT/uploads"
  else
    log "No host uploads directory yet (created on first upload)"
  fi
  exit 0
fi

nextjs_running || fail "nextjs container is not running; start the stack first"

cid="$(compose ps -q nextjs)"
[[ -n "$cid" ]] || fail "could not resolve nextjs container id"

mount="$(docker inspect -f '{{range .Mounts}}{{if eq .Destination "/app/uploads"}}{{.Type}} {{.Name}}{{end}}{{end}}' "$cid" || true)"
if [[ -z "$mount" ]]; then
  fail "/app/uploads is NOT a persisted mount — uploads will be lost when the container is recreated"
fi
log "OK: /app/uploads is persisted ($mount)"

if [[ "${1:-}" != "--deep" ]]; then
  exit 0
fi

sentinel=".persistence-check-$(date +%s)"
log "Writing sentinel and recreating the nextjs container"
compose exec -T nextjs sh -c "printf persist > /app/uploads/$sentinel"
compose up -d --force-recreate nextjs >/dev/null

for _ in $(seq 1 30); do
  nextjs_running && break
  sleep 1
done
nextjs_running || fail "nextjs did not come back up after recreation"

if compose exec -T nextjs test -f "/app/uploads/$sentinel"; then
  log "OK: sentinel survived container recreation"
  compose exec -T nextjs rm -f "/app/uploads/$sentinel"
else
  fail "sentinel was lost after container recreation — uploads are NOT persistent"
fi
