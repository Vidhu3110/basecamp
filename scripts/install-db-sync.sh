#!/usr/bin/env bash
# Install a launchd job that syncs dashboard.db to git every 10 minutes.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SYNC_SCRIPT="$REPO_ROOT/scripts/sync-db-to-git.sh"
PLIST_TEMPLATE="$REPO_ROOT/scripts/com.greenroom.db-sync.plist"
PLIST_DEST="$HOME/Library/LaunchAgents/com.greenroom.db-sync.plist"
LABEL="com.greenroom.db-sync"

chmod +x "$SYNC_SCRIPT"

mkdir -p "$REPO_ROOT/.logs"
mkdir -p "$HOME/Library/LaunchAgents"

sed \
  -e "s|__SYNC_SCRIPT__|$SYNC_SCRIPT|g" \
  -e "s|__REPO_ROOT__|$REPO_ROOT|g" \
  "$PLIST_TEMPLATE" > "$PLIST_DEST"

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST_DEST"
launchctl enable "gui/$(id -u)/$LABEL"
launchctl kickstart -k "gui/$(id -u)/$LABEL"

echo "Installed $LABEL"
echo "  Runs every 10 minutes + once now"
echo "  Log: $REPO_ROOT/.logs/db-sync.log"