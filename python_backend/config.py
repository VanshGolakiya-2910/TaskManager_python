"""
config.py — Centralised environment-variable loading.

Same constants that existed in the Node.js config/constants.js.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from the python_backend/ directory
_env_path = Path(__file__).parent / ".env"
load_dotenv(dotenv_path=_env_path)

# ── Database ─────────────────────────────────────────────────────────────────
DB_HOST     = os.getenv("DB_HOST", "localhost")
DB_PORT     = int(os.getenv("DB_PORT", "5432"))
DB_NAME     = os.getenv("DB_NAME", "taskmanager")
DB_USER     = os.getenv("DB_USER", "postgres")
DB_PASSWORD = os.getenv("DB_PASSWORD", "")

# ── Server ────────────────────────────────────────────────────────────────────
PORT     = int(os.getenv("PORT", "3000"))
NODE_ENV = os.getenv("NODE_ENV", "development")  # keep same key for compat

# ── JWT ───────────────────────────────────────────────────────────────────────
JWT_ACCESS_SECRET  = os.getenv("JWT_ACCESS_SECRET", "change_me_access")
JWT_REFRESH_SECRET = os.getenv("JWT_REFRESH_SECRET", "change_me_refresh")

ACCESS_TOKEN_TTL  = 15 * 60           # 15 minutes in seconds
REFRESH_TOKEN_TTL = 7 * 24 * 60 * 60  # 7 days in seconds

# ── Cookies ───────────────────────────────────────────────────────────────────
COOKIE_HTTP_ONLY = True
COOKIE_SAME_SITE = "Lax"
COOKIE_SECURE    = NODE_ENV == "production"

# ── Password ──────────────────────────────────────────────────────────────────
PASSWORD_SALT_ROUNDS = 12

# ── CORS ──────────────────────────────────────────────────────────────────────
_raw_origins = os.getenv("ALLOWED_ORIGINS", "")
_parsed      = [o.strip() for o in _raw_origins.split(",") if o.strip()]
ALLOWED_ORIGINS = _parsed if _parsed else [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:8000",
    "http://127.0.0.1:8000",
]

# ── File uploads ──────────────────────────────────────────────────────────────
UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB
