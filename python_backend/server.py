"""
server.py — Python HTTP server entry point.

Replaces Node.js src/server.js + src/app.js.

Uses Python stdlib http.server only — no framework.
"""

import json
import sys
import os
import logging
import traceback
from http.server import HTTPServer, BaseHTTPRequestHandler
from pathlib import Path

# ── Logging setup ─────────────────────────────────────────────────────────────
# Force stdout to be unbuffered so log lines appear immediately in files.
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(line_buffering=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
    handlers=[
        logging.StreamHandler(sys.stdout),   # → .logs/backend.log via nohup
    ],
)
log = logging.getLogger("taskmanager")

# Allow imports from python_backend/ root regardless of cwd
sys.path.insert(0, str(Path(__file__).parent))

import config
from database.connection import init_db
from router import build_router
from utils.request_parser import parse_cookies, parse_query_string, parse_body
from utils.response import send_json, error_response
from utils.api_error import ApiError

# Build router at import time (registers all routes)
_router = build_router()


class TaskManagerHandler(BaseHTTPRequestHandler):
    """
    Single request handler for the whole application.

    Lifecycle per request:
      1. Apply CORS headers
      2. Short-circuit OPTIONS preflight
      3. Parse request (cookies, query, body, files)
      4. Build ctx dict
      5. Dispatch through router (middleware → controller)
      6. Catch ApiError → JSON error response
      7. Catch unexpected Error → 500
    """

    # ── CORS ──────────────────────────────────────────────────────────────────

    def _cors_headers(self):
        origin = self.headers.get("Origin", "")
        
        # When credentials are included, we MUST send a specific origin, not "*"
        if origin and origin in config.ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
        elif origin:
            # Origin provided but not in allowed list - don't allow
            self.send_header("Access-Control-Allow-Origin", config.ALLOWED_ORIGINS[0])
        else:
            # No origin header (non-browser tools like curl) - allow first in list
            self.send_header("Access-Control-Allow-Origin", config.ALLOWED_ORIGINS[0])

        self.send_header("Access-Control-Allow-Credentials", "true")
        self.send_header(
            "Access-Control-Allow-Headers",
            "Content-Type, Authorization, X-Refresh-Token",
        )
        self.send_header(
            "Access-Control-Allow-Methods",
            "GET, POST, PUT, PATCH, DELETE, OPTIONS",
        )

    # ── OPTIONS preflight ─────────────────────────────────────────────────────

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors_headers()
        self.end_headers()

    # ── Common dispatcher ─────────────────────────────────────────────────────

    def _handle(self):
        try:
            # 1. Parse incoming request
            cookies = parse_cookies(self.headers.get("Cookie", ""))
            query   = parse_query_string(self.path)
            body, files = parse_body(self)

            ctx = {
                "method":  self.command,
                "path":    self.path,
                "headers": dict(self.headers),
                "cookies": cookies,
                "query":   query,
                "body":    body,
                "files":   files,
                "user":    None,
                "project": None,
            }

            # 2. Dispatch
            matched = _router.dispatch(self, ctx)

            if not matched:
                self.send_response(404)
                self._cors_headers()
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(
                    json.dumps(error_response("Not Found", 404)).encode()
                )

        except ApiError as e:
            log.warning("ApiError %s – %s  [%s %s]", e.status_code, e.message, ctx.get("method"), ctx.get("path"))
            self._send_error(e.status_code, e.message, e.errors)

        except Exception as e:
            log.error("Unhandled exception on %s %s", ctx.get("method"), ctx.get("path"), exc_info=True)
            # Don't expose internal errors to client
            self._send_error(500, "Internal Server Error")

    def _send_error(self, status: int, message: str, errors=None):
        body = json.dumps(error_response(message, status, errors)).encode("utf-8")
        try:
            self.send_response(status)
            self._cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
        except Exception:
            pass  # client may have disconnected

    # ── HTTP method dispatch ──────────────────────────────────────────────────

    def do_GET(self):    self._handle()
    def do_POST(self):   self._handle()
    def do_PUT(self):    self._handle()
    def do_PATCH(self):  self._handle()
    def do_DELETE(self): self._handle()

    # ── Request logging ───────────────────────────────────────────────────────

    def log_message(self, fmt, *args):
        log.info("%s  %s", self.address_string(), fmt % args)

    def log_error(self, fmt, *args):
        log.error("%s  %s", self.address_string(), fmt % args)


# ── Entry point ───────────────────────────────────────────────────────────────

def main():
    # Ensure uploads directory exists
    Path(config.UPLOAD_DIR).mkdir(parents=True, exist_ok=True)

    # Initialise PostgreSQL pool
    init_db()

    host = "0.0.0.0"
    port = config.PORT

    server = HTTPServer((host, port), TaskManagerHandler)
    log.info("Python Task Manager API running on http://%s:%s", host, port)
    log.info("Environment : %s", config.NODE_ENV)
    log.info("Allowed CORS: %s", ", ".join(config.ALLOWED_ORIGINS))
    log.info("DB          : %s:%s/%s", config.DB_HOST, config.DB_PORT, config.DB_NAME)

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        log.info("Shutting down.")
        server.server_close()


if __name__ == "__main__":
    main()
