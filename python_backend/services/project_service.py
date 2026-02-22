"""
services/project_service.py

Port of Node.js services/project.service.js.
All MySQL ?-params → %s.
Transactions use db.begin() / db.commit() / db.rollback().
"""

from utils.api_error import ApiError
from database.connection import DatabaseConnection


# ── CREATE PROJECT ────────────────────────────────────────────────────────────

def create_project(user_id: int, name: str) -> dict:
    if not name or not name.strip():
        raise ApiError(400, "Project name is required")

    with DatabaseConnection() as db:
        db.begin()
        try:
            project = db.execute_returning(
                """
                INSERT INTO projects (name, created_by)
                VALUES (%s, %s)
                RETURNING id, name
                """,
                (name.strip(), user_id),
            )

            db.execute(
                """
                INSERT INTO project_members (user_id, project_id, project_role)
                VALUES (%s, %s, 'project_manager')
                """,
                (user_id, project["id"]),
            )
            db.commit()
        except Exception:
            db.rollback()
            raise

    return {"id": project["id"], "name": project["name"]}


# ── ADD PROJECT MEMBER ────────────────────────────────────────────────────────

def add_project_member(project_id: int, target_user_id: int, role: str):
    valid_roles = ("manager", "project_manager", "member")
    if role not in valid_roles:
        raise ApiError(400, "Invalid project role")

    with DatabaseConnection() as db:
        project = db.fetchone(
            "SELECT id FROM projects WHERE id = %s",
            (project_id,),
        )
        if not project:
            raise ApiError(404, "Project not found")

        user = db.fetchone(
            "SELECT id, role FROM users WHERE id = %s",
            (target_user_id,),
        )
        if not user:
            raise ApiError(404, "User not found")

        # project_manager / member can only be in one project
        if user["role"] != "manager":
            existing = db.fetchall(
                "SELECT project_id FROM project_members WHERE user_id = %s",
                (target_user_id,),
            )
            if existing:
                label = "Project managers" if user["role"] == "project_manager" else "Members"
                raise ApiError(
                    409,
                    f"{label} can only be assigned to one project. "
                    "This user is already in another project.",
                )

        try:
            db.execute(
                """
                INSERT INTO project_members (user_id, project_id, project_role)
                VALUES (%s, %s, %s)
                """,
                (target_user_id, project_id, role),
            )
        except Exception as e:
            # psycopg2 raises UniqueViolation (code 23505) on duplicate
            if "23505" in str(e):
                raise ApiError(409, "User already in project")
            raise


# ── REMOVE PROJECT MEMBER ─────────────────────────────────────────────────────

def remove_project_member(project_id: int, target_user_id: int):
    with DatabaseConnection() as db:
        cur = db.execute(
            """
            DELETE FROM project_members
            WHERE project_id = %s AND user_id = %s
            """,
            (project_id, target_user_id),
        )
        if cur.rowcount == 0:
            raise ApiError(404, "Project member not found")


# ── TRANSFER OWNERSHIP ────────────────────────────────────────────────────────

def transfer_project_ownership(project_id: int, new_manager_id: int):
    with DatabaseConnection() as db:
        db.begin()
        try:
            project = db.fetchone(
                "SELECT id FROM projects WHERE id = %s",
                (project_id,),
            )
            if not project:
                raise ApiError(404, "Project not found")

            member = db.fetchone(
                """
                SELECT user_id FROM project_members
                WHERE project_id = %s AND user_id = %s
                """,
                (project_id, new_manager_id),
            )
            if not member:
                raise ApiError(400, "User is not a project member")

            db.execute(
                "UPDATE projects SET created_by = %s WHERE id = %s",
                (new_manager_id, project_id),
            )

            db.execute(
                """
                UPDATE project_members
                SET project_role = 'project_manager'
                WHERE project_id = %s AND user_id = %s
                """,
                (project_id, new_manager_id),
            )
            db.commit()
        except Exception:
            db.rollback()
            raise


# ── GET MY PROJECTS ───────────────────────────────────────────────────────────

def get_my_projects(user_id: int) -> list:
    with DatabaseConnection() as db:
        rows = db.fetchall(
            """
            SELECT
              p.id,
              p.name,
              p.created_by,
              p.created_at,
              pm.project_role
            FROM projects p
            JOIN project_members pm ON pm.project_id = p.id
            WHERE pm.user_id = %s
            ORDER BY p.created_at DESC
            """,
            (user_id,),
        )
    return rows


# ── GET PROJECT MEMBERS ───────────────────────────────────────────────────────

def get_project_members(project_id: int) -> list:
    with DatabaseConnection() as db:
        rows = db.fetchall(
            """
            SELECT
              u.id,
              u.email,
              u.name,
              u.role,
              pm.project_role,
              pm.joined_at
            FROM project_members pm
            JOIN users u ON u.id = pm.user_id
            WHERE pm.project_id = %s
            ORDER BY pm.joined_at ASC
            """,
            (project_id,),
        )
    return rows


# ── GET PROJECT DETAILS ───────────────────────────────────────────────────────

def get_project_details(project_id: int) -> dict:
    with DatabaseConnection() as db:
        project = db.fetchone(
            """
            SELECT
              p.id,
              p.name,
              p.created_by,
              p.created_at,
              u.email AS owner_email,
              u.name  AS owner_name
            FROM projects p
            JOIN users u ON u.id = p.created_by
            WHERE p.id = %s
            """,
            (project_id,),
        )
    if not project:
        raise ApiError(404, "Project not found")
    return project
