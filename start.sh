#!/usr/bin/env bash
# ─── BaseCamp Dashboard Launcher ─────────────────────────────────────────────
# Works on macOS and Linux. Run: bash start.sh  (or chmod +x start.sh && ./start.sh)

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
BACKEND_DIR="$SCRIPT_DIR/backend"
FRONTEND_DIR="$SCRIPT_DIR/frontend"

GREEN='\033[0;32m'; CYAN='\033[0;36m'; YELLOW='\033[1;33m'; RED='\033[0;31m'; NC='\033[0m'
step() { echo -e "${CYAN}[BaseCamp]${NC} $1"; }
ok()   { echo -e "${GREEN}  ✔ $1${NC}"; }
warn() { echo -e "${YELLOW}  ⚠ $1${NC}"; }
die()  { echo -e "${RED}  ✗ $1${NC}"; exit 1; }

echo ""
echo "  ╔══════════════════════════════════════╗"
echo "  ║     BaseCamp Dashboard Launcher      ║"
echo "  ╚══════════════════════════════════════╝"
echo ""

# ── Find Python (3.x) ─────────────────────────────────────────────────────────
PYTHON=""
for candidate in python3.12 python3.11 python3.10 python3 python; do
  if command -v "$candidate" &>/dev/null; then
    ver=$("$candidate" -c "import sys; print(sys.version_info.major)" 2>/dev/null || echo "0")
    if [ "$ver" = "3" ]; then
      PYTHON="$candidate"
      break
    fi
  fi
done
[ -z "$PYTHON" ] && die "Python 3 not found. Install from https://python.org"
ok "Python: $($PYTHON --version)"

# ── Find pip ──────────────────────────────────────────────────────────────────
PIP=""
for candidate in pip3.12 pip3.11 pip3.10 pip3 pip; do
  if command -v "$candidate" &>/dev/null; then
    PIP="$candidate"
    break
  fi
done
# Fallback to python -m pip
[ -z "$PIP" ] && PIP="$PYTHON -m pip"
ok "pip: $PIP"

# ── Sync root .env to backend if present ──────────────────────────────────────
if [ -f "$SCRIPT_DIR/.env" ] && [ ! -f "$BACKEND_DIR/.env" ]; then
  cp "$SCRIPT_DIR/.env" "$BACKEND_DIR/.env"
  warn "Copied root .env → backend/.env"
fi

# ── Kill existing servers ─────────────────────────────────────────────────────
step "Stopping any previous server instances..."
pkill -f "uvicorn main:app" 2>/dev/null || true
pkill -f "vite" 2>/dev/null || true
sleep 0.5

# ── Install Python dependencies ───────────────────────────────────────────────
step "Checking Python dependencies..."
$PIP install -r "$BACKEND_DIR/requirements.txt" --quiet --disable-pip-version-check
ok "Python packages ready"

# ── Install Node dependencies ─────────────────────────────────────────────────
step "Checking Node.js dependencies..."
if ! command -v node &>/dev/null; then
  die "Node.js not found. Install LTS from https://nodejs.org"
fi
if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  step "Installing Node packages (first time)..."
  npm --prefix "$FRONTEND_DIR" install --silent
fi
ok "Node packages ready (Node $(node --version))"

# ── DB auto-sync to git (every 10 min, macOS) ─────────────────────────────────
if [[ "$(uname)" == "Darwin" ]]; then
  step "Ensuring DB auto-sync to git..."
  if bash "$SCRIPT_DIR/scripts/install-db-sync.sh" >/dev/null 2>&1; then
    ok "DB sync active — pushes dashboard.db every 10 min when changed"
  else
    warn "DB sync job not installed (run: bash scripts/install-db-sync.sh)"
  fi
fi

# ── Start Backend ─────────────────────────────────────────────────────────────
step "Starting backend  → http://localhost:8000"
cd "$BACKEND_DIR"
$PYTHON -m uvicorn main:app --reload --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!

sleep 2

# ── Start Frontend ────────────────────────────────────────────────────────────
step "Starting frontend → http://localhost:5174"
cd "$FRONTEND_DIR"
npm run dev &
FRONTEND_PID=$!

sleep 2

# ── Get local network IP ──────────────────────────────────────────────────────
LOCAL_IP=""
if [[ "$(uname)" == "Darwin" ]]; then
  LOCAL_IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "")
else
  LOCAL_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "")
fi

# ── Open browser ──────────────────────────────────────────────────────────────
sleep 1
if [[ "$(uname)" == "Darwin" ]]; then
  open "http://localhost:5174" 2>/dev/null || true
else
  xdg-open "http://localhost:5174" 2>/dev/null || true
fi

echo ""
echo "  ╔══════════════════════════════════════╗"
echo "  ║       BaseCamp is running! 🚀        ║"
echo "  ╠══════════════════════════════════════╣"
echo "  ║  Local:   http://localhost:5174      ║"
if [ -n "$LOCAL_IP" ]; then
printf   "  ║  Network: http://%-20s║\n" "$LOCAL_IP:5174"
fi
echo "  ║  API:     http://localhost:8000      ║"
echo "  ╚══════════════════════════════════════╝"
echo ""
echo "  Press Ctrl+C to stop all servers"
echo ""

# ── Cleanup on exit ───────────────────────────────────────────────────────────
cleanup() {
  echo ""
  step "Shutting down..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
  pkill -f "uvicorn main:app" 2>/dev/null || true
  pkill -f "vite" 2>/dev/null || true
  echo "  Stopped. Goodbye!"
}
trap cleanup EXIT INT TERM

wait
