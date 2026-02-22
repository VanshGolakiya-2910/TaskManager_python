"""
middlewares/auth_middleware.py

Mirrors Node.js middlewares/auth.middleware.js.
Reads JWT from:
  1. Cookie: accessToken
  2. Authorization: Bearer <token>

Attaches ctx["user"] = { id, role }.
"""

import jwt as pyjwt
from utils.api_error import ApiError
from utils.token import verify_access_token


def authenticate(ctx: dict):
    """
    Middleware: verify JWT and attach user to ctx.

    Raises ApiError(401) if missing or invalid.
    """
    cookies = ctx.get("cookies", {})
    headers = ctx.get("headers", {})

    token = None

    # Cookie-first (matches Node.js behaviour)
    if cookies.get("accessToken"):
        token = cookies["accessToken"]

    # Bearer fallback
    if not token:
        auth_header = headers.get("authorization") or headers.get("Authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]

    if not token:
        raise ApiError(401, "Unauthorized")

    try:
        decoded = verify_access_token(token)
    except pyjwt.ExpiredSignatureError:
        raise ApiError(401, "Token expired")
    except pyjwt.PyJWTError:
        raise ApiError(401, "Unauthorized")

    ctx["user"] = {
        "id": decoded["id"],
        "role": decoded["role"],
    }
