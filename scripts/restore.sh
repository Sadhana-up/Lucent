#!/usr/bin/env bash
set -euo pipefail

# Restores a backup created by scripts/backup.sh.
#
#   ./scripts/restore.sh backups/20261212T...
#
# This REPLACES the current database contents and uploads. Test the procedure
# on a staging host first. Requires an explicit confirmation.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

SRC_DIR="${1:-}"
POSTGRES_USER="${POSTGRES_USER:-lucent}"
POSTGRES_DB="${POSTGRES_DB:-lucent_db}"

if [ -z "$SRC_DIR" ] || [ ! -f "$SRC_DIR/database.dump" ]; then
  echo "Usage: $0 <backup-directory>" >&2
  exit 1
fi

if [ "${CONFIRM_RESTORE:-}" != "yes" ]; then
  echo "This will REPLACE database '$POSTGRES_DB' and uploaded media."
  echo "Re-run with CONFIRM_RESTORE=yes to continue."
  exit 1
fi

echo "==> Verifying checksums"
(cd "$SRC_DIR" && sha256sum -c SHA256SUMS)

echo "==> Stopping app containers"
docker compose stop nextjs fastapi

echo "==> Restoring PostgreSQL"
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  --clean --if-exists --no-owner --no-privileges < "$SRC_DIR/database.dump"

echo "==> Restoring uploaded media"
docker compose run --rm --no-deps -T --entrypoint sh nextjs \
  -c 'tar -C /app -xzf -' < "$SRC_DIR/uploads.tar.gz"

if [ -f "$SRC_DIR/artifacts.tar.gz" ] && [ "${RESTORE_AI_ARTIFACTS:-no}" = "yes" ]; then
  echo "==> Restoring AI artifacts"
  docker compose run --rm --no-deps -T --entrypoint sh fastapi \
    -c 'tar -C /app -xzf -' < "$SRC_DIR/artifacts.tar.gz"
fi

echo "==> Starting app containers"
docker compose up -d nextjs fastapi

echo "Restore complete. Verify login, catalog images and one order."
