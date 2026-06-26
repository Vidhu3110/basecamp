#!/usr/bin/env bash
# Commit and push backend/dashboard.db when it has changed.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DB_PATH="backend/dashboard.db"
LOG_DIR="$REPO_ROOT/.logs"
LOG_FILE="$LOG_DIR/db-sync.log"
LOCK_DIR="/tmp/greenroom-db-sync.lockdir"

mkdir -p "$LOG_DIR"

log() {
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*" >> "$LOG_FILE"
}

if ! mkdir "$LOCK_DIR" 2>/dev/null; then
  log "skip: another sync is running"
  exit 0
fi
trap 'rmdir "$LOCK_DIR" 2>/dev/null || true' EXIT

cd "$REPO_ROOT"

if [[ ! -f "$DB_PATH" ]]; then
  log "skip: $DB_PATH not found"
  exit 0
fi

if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  log "error: not a git repository"
  exit 1
fi

if git diff --quiet -- "$DB_PATH" 2>/dev/null && git diff --cached --quiet -- "$DB_PATH" 2>/dev/null; then
  log "skip: no changes to $DB_PATH"
  exit 0
fi

git add -- "$DB_PATH"
git commit -m "chore(db): auto-sync dashboard.db ($(date '+%Y-%m-%d %H:%M'))" --no-verify

BRANCH="$(git rev-parse --abbrev-ref HEAD)"
if git push origin "$BRANCH" >> "$LOG_FILE" 2>&1; then
  log "pushed $DB_PATH to origin/$BRANCH"
else
  log "error: git push failed — commit kept locally"
  exit 1
fi