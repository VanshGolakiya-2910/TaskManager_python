#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# stop-dev.sh  –  Shut down the full Task Manager dev stack in one command.
#
#   Stops:
#     1. HTML Frontend  (SPA server on port 8000)
#     2. Python API  server
#     3. PostgreSQL  Docker container   (pass --keep-db to leave it running)
#
#   Usage:
#     ./stop-dev.sh            # stop everything
#     ./stop-dev.sh --keep-db  # stop API + frontend, leave Postgres running
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PID_DIR="$ROOT/.pids"

KEEP_DB=false
for arg in "$@"; do [[ "$arg" == "--keep-db" ]] && KEEP_DB=true; done

bold()  { printf "\033[1m%s\033[0m\n"  "$*"; }
green() { printf "\033[32m%s\033[0m\n" "$*"; }
info()  { printf "  \033[36m→\033[0m  %s\n" "$*"; }

# ── helper: kill by PID file ──────────────────────────────────────────────────
kill_pid_file() {
  local label="$1"
  local pid_file="$2"

  if [[ -f "$pid_file" ]]; then
    local pid
    pid="$(cat "$pid_file")"
    if kill -0 "$pid" 2>/dev/null; then
      info "Stopping $label (PID $pid) …"
      # SIGTERM first, then SIGKILL if needed
      kill "$pid" 2>/dev/null || true
      for i in $(seq 1 5); do
        kill -0 "$pid" 2>/dev/null || break
        sleep 0.5
      done
      if kill -0 "$pid" 2>/dev/null; then
        kill -9 "$pid" 2>/dev/null || true
      fi
      green "  ✔ $label stopped"
    else
      info "$label was not running"
    fi
    rm -f "$pid_file"
  else
    info "No PID file for $label — skipping"
  fi
}

bold "Stopping Task Manager dev stack …"
echo ""

# ── 1. Frontend ───────────────────────────────────────────────────────────────
kill_pid_file "HTML Frontend" "$PID_DIR/frontend.pid"

# ── 2. Backend ────────────────────────────────────────────────────────────────
kill_pid_file "Backend (Python API)" "$PID_DIR/backend.pid"

# ── 3. PostgreSQL Docker container ───────────────────────────────────────────
if [[ "$KEEP_DB" == "false" ]]; then
  info "Stopping PostgreSQL container …"
  if docker ps --filter "name=taskmanager_db_dev" --format "{{.Names}}" | grep -q taskmanager_db_dev; then
    docker compose --env-file "$ROOT/.env.docker" stop
    green "  ✔ PostgreSQL stopped"
  else
    info "Container was not running"
  fi
else
  info "PostgreSQL left running (--keep-db)"
fi

echo ""
bold "All services stopped."
echo ""
