"""
services/auth_service.py

Port of Node.js services/auth.service.js.
MySQL parameterisation (?) → PostgreSQL parameterisation (%s).
mysql2 result[0] rows → direct list from psycopg2 fetchall/fetchone.
"""

import hashlib
import secrets
import datetime

import jwt as pyjwt

from utils.api_error import ApiError
from utils.password import hash_password, compare_password
from utils.token import (
    generate_access_token,
    generate_refresh_token,
    verify_refresh_token,
    seconds_from_now,
)
from config import REFRESH_TOKEN_TTL, ACCESS_TOKEN_TTL
from database.connection import DatabaseConnection


# ── REGISTER ──────────────────────────────────────────────────────────────────

def register_user(email: str, password: str, role: str) -> dict:
    if not email or not email.strip():
        raise ApiError(400, "Email is required")
    if not password or len(password) < 6:
        raise ApiError(400, "Password must be at least 6 characters")
    valid_roles = ("manager", "project_manager", "member")
    if role not in valid_roles:
        raise ApiError(400, f"Role must be one of: {', '.join(valid_roles)}")

    with DatabaseConnection() as db:
        existing = db.fetchone(
            "SELECT id FROM users WHERE email = %s",
            (email,),
        )
        if existing:
            raise ApiError(409, "Email already registered")

        password_hash = hash_password(password)

        new_user = db.execute_returning(
            """
            INSERT INTO users (email, password_hash, role)
            VALUES (%s, %s, %s)
            RETURNING id, role
            """,
            (email, password_hash, role),
        )

        payload = {"id": new_user["id"], "role": new_user["role"]}
        access_token  = generate_access_token(payload)
        refresh_token = generate_refresh_token(payload)

        db.execute(
            """
            INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
            VALUES (%s, %s, %s)
            """,
            (new_user["id"], refresh_token, seconds_from_now(REFRESH_TOKEN_TTL)),
        )

    return {"access_token": access_token, "refresh_token": refresh_token}


# ── LOGIN ─────────────────────────────────────────────────────────────────────

def login_user(email: str, password: str) -> dict:
    with DatabaseConnection() as db:
        user = db.fetchone(
            "SELECT id, password_hash, role FROM users WHERE email = %s",
            (email,),
        )
        if not user:
            raise ApiError(401, "Invalid credentials")

        if not compare_password(password, user["password_hash"]):
            raise ApiError(401, "Invalid credentials")

        # Clear existing sessions (matches Node.js behaviour)
        db.execute(
            "DELETE FROM refresh_tokens WHERE user_id = %s",
            (user["id"],),
        )

        payload = {"id": user["id"], "role": user["role"]}
        access_token  = generate_access_token(payload)
        refresh_token = generate_refresh_token(payload)

        db.execute(
            """
            INSERT INTO refresh_tokens (user_id, token_hash, expires_at)
            VALUES (%s, %s, %s)
            """,
            (user["id"], refresh_token, seconds_from_now(REFRESH_TOKEN_TTL)),
        )

    return {"access_token": access_token, "refresh_token": refresh_token}


# ── REFRESH ACCESS TOKEN ──────────────────────────────────────────────────────

def refresh_access_token(ctx: dict) -> dict:
    """
    Accepts refresh token from:
      1. Cookie: refreshToken
      2. Body:   refreshToken
      3. Header: x-refresh-token
      4. Header: Authorization: Bearer <token>
    """
    cookies = ctx.get("cookies", {})
    body    = ctx.get("body", {})
    headers = ctx.get("headers", {})

    refresh_token = (
        cookies.get("refreshToken")
        or body.get("refreshToken")
        or headers.get("x-refresh-token")
        or (headers.get("Authorization", "").replace("Bearer ", "").strip() or None)
    )

    if not refresh_token:
        raise ApiError(401, "REFRESH_TOKEN_MISSING")

    try:
        payload = verify_refresh_token(refresh_token)
    except pyjwt.PyJWTError:
        raise ApiError(401, "INVALID_REFRESH_TOKEN")

    with DatabaseConnection() as db:
        row = db.fetchone(
            """
            SELECT id, user_id, expires_at
            FROM refresh_tokens
            WHERE token_hash = %s
            """,
            (refresh_token,),
        )

    if not row:
        raise ApiError(401, "REFRESH_TOKEN_NOT_FOUND")

    if row["expires_at"] < datetime.datetime.now(tz=datetime.timezone.utc):
        raise ApiError(401, "REFRESH_TOKEN_EXPIRED")

    access_token = generate_access_token({"id": payload["id"], "role": payload["role"]})

    return {
        "access_token": access_token,
        "user": {"id": payload["id"], "role": payload["role"]},
    }


# ── LOGOUT ────────────────────────────────────────────────────────────────────

def logout_user(ctx: dict):
    refresh_token = ctx.get("cookies", {}).get("refreshToken")
    if refresh_token:
        with DatabaseConnection() as db:
            db.execute(
                "DELETE FROM refresh_tokens WHERE token_hash = %s",
                (refresh_token,),
            )


# ── FORGOT PASSWORD ───────────────────────────────────────────────────────────

def forgot_password_service(email: str) -> dict:
    with DatabaseConnection() as db:
        user = db.fetchone(
            "SELECT id, email, name FROM users WHERE email = %s",
            (email,),
        )

    if not user:
        # Don't reveal whether email exists
        return {"success": True, "message": "If the email exists, a reset token has been generated"}

    reset_token  = secrets.token_hex(32)
    token_hash   = hashlib.sha256(reset_token.encode()).hexdigest()
    expires_at   = datetime.datetime.utcnow() + datetime.timedelta(hours=1)

    with DatabaseConnection() as db:
        # Invalidate any existing tokens for this user
        db.execute(
            "DELETE FROM password_reset_tokens WHERE user_id = %s",
            (user["id"],),
        )
        db.execute(
            """
            INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
            VALUES (%s, %s, %s)
            """,
            (user["id"], token_hash, expires_at),
        )

    # In production you would email reset_token; for dev, return it directly
    return {
        "success": True,
        "message": "If the email exists, a reset token has been generated",
        "reset_token": reset_token,  # remove in production
    }


# ── RESET PASSWORD ────────────────────────────────────────────────────────────

def reset_password_service(token: str, new_password: str) -> dict:
    token_hash = hashlib.sha256(token.encode()).hexdigest()

    with DatabaseConnection() as db:
        row = db.fetchone(
            """
            SELECT id, user_id, expires_at, used
            FROM password_reset_tokens
            WHERE token_hash = %s
            """,
            (token_hash,),
        )

        if not row:
            raise ApiError(400, "Invalid or expired reset token")

        if row["used"]:
            raise ApiError(400, "Reset token already used")

        if row["expires_at"] < datetime.datetime.now(tz=datetime.timezone.utc):
            raise ApiError(400, "Reset token expired")

        new_hash = hash_password(new_password)

        db.execute(
            "UPDATE users SET password_hash = %s WHERE id = %s",
            (new_hash, row["user_id"]),
        )

        db.execute(
            "UPDATE password_reset_tokens SET used = TRUE WHERE id = %s",
            (row["id"],),
        )

    return {"success": True, "message": "Password reset successfully"}
