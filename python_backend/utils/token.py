"""
utils/token.py — JWT helpers.

Mirrors Node.js utils/token.js.
PyJWT uses integer seconds for exp; Node.js jsonwebtoken does too when you pass a number.
"""

import time
import jwt
from config import JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, ACCESS_TOKEN_TTL, REFRESH_TOKEN_TTL


def generate_access_token(payload: dict) -> str:
    data = {**payload, "exp": int(time.time()) + ACCESS_TOKEN_TTL}
    return jwt.encode(data, JWT_ACCESS_SECRET, algorithm="HS256")


def generate_refresh_token(payload: dict) -> str:
    data = {**payload, "exp": int(time.time()) + REFRESH_TOKEN_TTL}
    return jwt.encode(data, JWT_REFRESH_SECRET, algorithm="HS256")


def verify_access_token(token: str) -> dict:
    """Raises jwt.PyJWTError on failure."""
    return jwt.decode(token, JWT_ACCESS_SECRET, algorithms=["HS256"])


def verify_refresh_token(token: str) -> dict:
    """Raises jwt.PyJWTError on failure."""
    return jwt.decode(token, JWT_REFRESH_SECRET, algorithms=["HS256"])


def seconds_from_now(seconds: int):
    """Return a datetime string suitable for PostgreSQL TIMESTAMP comparison."""
    import datetime
    return datetime.datetime.utcnow() + datetime.timedelta(seconds=seconds)
