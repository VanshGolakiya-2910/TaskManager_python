"""
services/user_service.py

Port of Node.js services/user.service.js.
GROUP_CONCAT → STRING_AGG (PostgreSQL equivalent).
"""

from utils.api_error import ApiError
from utils.password import hash_password
from database.connection import DatabaseConnection
import secrets


# ── GET CURRENT USER ──────────────────────────────────────────────────────────

def get_current_user(user_id: int) -> dict:
    with DatabaseConnection() as db:
        user = db.fetchone(
            """
            SELECT id, email, name, role, created_at
            FROM users
            WHERE id = %s
            """,
            (user_id,),
        )
    if not user:
        raise ApiError(404, "User not found")
    return user


# ── GET ALL USERS ─────────────────────────────────────────────────────────────

def get_all_users(requesting_user: dict) -> list:
    if requesting_user["role"] not in ("manager", "project_manager"):
        raise ApiError(403, "Forbidden")

    with DatabaseConnection() as db:
        users = db.fetchall(
            """
            SELECT id, email, name, role, created_at
            FROM users
            ORDER BY created_at DESC
            """,
        )
    return users


# ── GET AVAILABLE USERS WITH PROJECT ASSIGNMENTS ──────────────────────────────

def get_available_users(requesting_user: dict) -> list:
    if requesting_user["role"] not in ("manager", "project_manager"):
        raise ApiError(403, "Forbidden")

    with DatabaseConnection() as db:
        users = db.fetchall(
            """
            SELECT
              u.id,
              u.email,
              u.name,
              u.role,
              STRING_AGG(
                CASE WHEN p.id IS NOT NULL
                     THEN p.id::text || ':' || p.name
                END,
                '||'
                ORDER BY p.name
              ) AS projects
            FROM users u
            LEFT JOIN project_members pm ON u.id = pm.user_id
            LEFT JOIN projects p ON pm.project_id = p.id
            GROUP BY u.id
            ORDER BY u.name, u.email
            """,
        )

    # Parse the STRING_AGG result into list of objects
    result = []
    for user in users:
        raw_projects = user.get("projects") or ""
        parsed = []
        if raw_projects:
            for proj in raw_projects.split("||"):
                parts = proj.split(":", 1)
                if len(parts) == 2 and parts[0].strip():
                    parsed.append({"id": int(parts[0]), "name": parts[1]})
        result.append({**user, "projects": parsed})
    return result


# ── CREATE USER (MANAGER ONLY) ────────────────────────────────────────────────

def create_user_by_manager(manager_user: dict, email: str, role: str) -> dict:
    if manager_user["role"] not in ("manager", "project_manager"):
        raise ApiError(403, "Only managers can create users")

    with DatabaseConnection() as db:
        existing = db.fetchone(
            "SELECT id FROM users WHERE email = %s",
            (email,),
        )
        if existing:
            raise ApiError(409, "Email already registered")

        temp_password = secrets.token_urlsafe(8)
        password_hash = hash_password(temp_password)

        new_user = db.execute_returning(
            """
            INSERT INTO users (email, password_hash, role)
            VALUES (%s, %s, %s)
            RETURNING id, email, role
            """,
            (email, password_hash, role),
        )

    return {
        "id": new_user["id"],
        "email": new_user["email"],
        "role": new_user["role"],
        "temporary_password": temp_password,
    }


# ── UPDATE PROFILE ────────────────────────────────────────────────────────────

def update_profile(user_id: int, data: dict) -> dict:
    """
    Allows updating: name, password (requires current_password verification).
    """
    with DatabaseConnection() as db:
        user = db.fetchone(
            "SELECT id, password_hash, name FROM users WHERE id = %s",
            (user_id,),
        )
        if not user:
            raise ApiError(404, "User not found")

        updates = []
        params  = []

        if "name" in data:
            updates.append("name = %s")
            params.append(data["name"])

        if "password" in data:
            from utils.password import compare_password
            if not data.get("current_password"):
                raise ApiError(400, "current_password required")
            if not compare_password(data["current_password"], user["password_hash"]):
                raise ApiError(401, "Current password incorrect")
            updates.append("password_hash = %s")
            params.append(hash_password(data["password"]))

        if not updates:
            raise ApiError(400, "Nothing to update")

        params.append(user_id)
        updated = db.execute_returning(
            f"""
            UPDATE users SET {', '.join(updates)}
            WHERE id = %s
            RETURNING id, email, name, role, created_at
            """,
            params,
        )

    return updated
