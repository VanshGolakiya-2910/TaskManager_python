#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# start-dev.sh  –  Start the full Task Manager dev stack in one command.
#
#   Starts:
#     1. PostgreSQL  (Docker container: taskmanager_db_dev on port 5433)
#     2. Python API  (stdlib HTTP server on port 3000)
#     3. HTML Frontend  (SPA server on port 8000)
#
#   Usage:
#     ./start-dev.sh           # start everything
#     ./start-dev.sh --no-ui   # skip frontend (API + DB only)
#
#   Run  ./stop-dev.sh  to tear everything down cleanly.
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_DIR="$ROOT/.pids"
LOG_DIR="$ROOT/.logs"
BACKEND_DIR="$ROOT/python_backend"
FRONTEND_DIR="$ROOT/frontend_html"

NO_UI=false
for arg in "$@"; do [[ "$arg" == "--no-ui" ]] && NO_UI=true; done

# ── helpers ───────────────────────────────────────────────────────────────────
bold()  { printf "\033[1m%s\033[0m\n"  "$*"; }
green() { printf "\033[32m%s\033[0m\n" "$*"; }
red()   { printf "\033[31m%s\033[0m\n" "$*"; }
info()  { printf "  \033[36m→\033[0m  %s\n" "$*"; }

mkdir -p "$PID_DIR" "$LOG_DIR"

# ── 1. PostgreSQL via Docker ──────────────────────────────────────────────────
bold "[ 1/3 ]  PostgreSQL (Docker)"
if ! docker info &>/dev/null; then
  red "ERROR: Docker is not running. Start Docker and try again."
  exit 1
fi

if docker ps --filter "name=taskmanager_db_dev" --format "{{.Names}}" | grep -q taskmanager_db_dev; then
  info "Container already running — skipping"
else
  info "Starting container …"
  docker compose --env-file "$ROOT/.env.docker" up -d
fi

# Wait until the Postgres health-check passes (up to 30 s)
info "Waiting for Postgres to be healthy …"
for i in $(seq 1 30); do
  status="$(docker inspect --format='{{.State.Health.Status}}' taskmanager_db_dev 2>/dev/null || echo 'missing')"
  if [[ "$status" == "healthy" ]]; then
    green "  ✔ Postgres healthy"
    break
  fi
  if [[ $i -eq 30 ]]; then
    red "ERROR: Postgres did not become healthy after 30 s."
    docker logs --tail 20 taskmanager_db_dev 2>&1 || true
    exit 1
  fi
  sleep 1
done

# ── 2. Python API backend ─────────────────────────────────────────────────────
bold "[ 2/3 ]  Python API (port 3000)"
BACKEND_PID_FILE="$PID_DIR/backend.pid"
BACKEND_LOG="$LOG_DIR/backend.log"

# Kill any stale instance
if [[ -f "$BACKEND_PID_FILE" ]]; then
  OLD_PID="$(cat "$BACKEND_PID_FILE")"
  if kill -0 "$OLD_PID" 2>/dev/null; then
    info "Stopping stale backend (PID $OLD_PID) …"
    kill "$OLD_PID" 2>/dev/null || true
    sleep 1
  fi
  rm -f "$BACKEND_PID_FILE"
fi

PYTHON_BIN="${PYTHON:-/bin/python3}"
if ! command -v "$PYTHON_BIN" &>/dev/null; then
  PYTHON_BIN="$(command -v python3 || command -v python)"
fi

cd "$BACKEND_DIR"
# -u = unbuffered so every log line flushes immediately to the file
nohup "$PYTHON_BIN" -u server.py > "$BACKEND_LOG" 2>&1 &
echo $! > "$BACKEND_PID_FILE"
cd "$ROOT"

# Wait for port 3000
info "Waiting for API to accept connections …"
for i in $(seq 1 20); do
  if curl -sf http://localhost:3000/api/v1/auth/login \
       -H "Content-Type: application/json" \
       -d '{}' &>/dev/null || \
     nc -z localhost 3000 2>/dev/null; then
    green "  ✔ API running (PID $(cat "$BACKEND_PID_FILE"))"
    break
  fi
  if [[ $i -eq 20 ]]; then
    red "ERROR: API did not start. Check $BACKEND_LOG"
    tail -20 "$BACKEND_LOG"
    exit 1
  fi
  sleep 1
done

# ── 3. HTML Frontend (SPA) ───────────────────────────────────────────────────
if [[ "$NO_UI" == "false" ]]; then
  bold "[ 3/3 ]  HTML Frontend (port 8000)"
  FRONTEND_PID_FILE="$PID_DIR/frontend.pid"
  FRONTEND_LOG="$LOG_DIR/frontend.log"

  if [[ -f "$FRONTEND_PID_FILE" ]]; then
    OLD_PID="$(cat "$FRONTEND_PID_FILE")"
    if kill -0 "$OLD_PID" 2>/dev/null; then
      info "Stopping stale frontend (PID $OLD_PID) …"
      kill "$OLD_PID" 2>/dev/null || true
      sleep 1
    fi
    rm -f "$FRONTEND_PID_FILE"
  fi

  cd "$FRONTEND_DIR"
  nohup "$PYTHON_BIN" -u server.py > "$FRONTEND_LOG" 2>&1 &
  echo $! > "$FRONTEND_PID_FILE"
  cd "$ROOT"

  info "Waiting for HTML frontend server …"
  for i in $(seq 1 20); do
    if curl -sf http://localhost:8000 &>/dev/null; then
      green "  ✔ Frontend running (PID $(cat "$FRONTEND_PID_FILE"))"
      break
    fi
    if [[ $i -eq 20 ]]; then
      red "WARNING: Frontend did not respond on :8000. Check $FRONTEND_LOG"
    fi
    sleep 1
  done
else
  bold "[ 3/3 ]  Frontend skipped (--no-ui)"
fi

# ── Summary ───────────────────────────────────────────────────────────────────
echo ""
bold "════════════════════════════════════════"
bold " Stack is UP"
bold "════════════════════════════════════════"
echo ""
echo "  PostgreSQL   localhost:5433 (docker)"
echo "  API          http://localhost:3000"
[[ "$NO_UI" == "false" ]] && echo "  Frontend     http://localhost:8000"
echo ""
bold "  Test login:"
echo "    email     admin@taskmanager.com"
echo "    password  admin123"
echo "    role      manager (full access)"
echo ""
echo "  Logs:"
echo "    Backend   $BACKEND_LOG"
[[ "$NO_UI" == "false" ]] && echo "    Frontend  $FRONTEND_LOG"
echo ""
bold "  Run  ./stop-dev.sh  to shut everything down."
echo ""
