#!/usr/bin/env bash
set -euo pipefail

# Creates a consistent backup of PostgreSQL, uploaded media and deliberately
# retained AI artifacts. Run from the repository root on the Docker host.
#
#   ./scripts/backup.sh [output-directory]
#
# Restore with ./scripts/restore.sh <backup-directory>.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT_DIR="${1:-$ROOT_DIR/backups/$STAMP}"
POSTGRES_USER="${POSTGRES_USER:-lucent}"
POSTGRES_DB="${POSTGRES_DB:-lucent_db}"

mkdir -p "$OUT_DIR"
chmod 700 "$OUT_DIR"

echo "==> PostgreSQL dump"
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "$OUT_DIR/database.dump"

echo "==> Uploaded media"
docker compose exec -T nextjs tar -C /app -czf - uploads > "$OUT_DIR/uploads.tar.gz"

echo "==> AI artifacts"
docker compose exec -T fastapi tar -C /app -czf - artifacts > "$OUT_DIR/artifacts.tar.gz" || true

echo "==> Checksums"
(cd "$OUT_DIR" && sha256sum database.dump uploads.tar.gz > SHA256SUMS)
[ -f "$OUT_DIR/artifacts.tar.gz" ] && (cd "$OUT_DIR" && sha256sum artifacts.tar.gz >> SHA256SUMS)

echo "Backup written to $OUT_DIR"
echo "Keep at least one copy off this host."
