#!/usr/bin/env bash
set -euo pipefail

LABEL="com.greenroom.db-sync"
PLIST_DEST="$HOME/Library/LaunchAgents/com.greenroom.db-sync.plist"

launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
rm -f "$PLIST_DEST"

echo "Removed $LABEL"