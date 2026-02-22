"""
middlewares/project_scope_middleware.py

Mirrors Node.js middlewares/projectScope.middleware.js.

Verifies that the authenticated user is a member of the project identified by
ctx["path_params"]["projectId"].  Attaches ctx["project"] = { id, role }.
"""

from utils.api_error import ApiError
from database.connection import DatabaseConnection


def project_scope(ctx: dict):
    """
    Check project membership and attach project context.

    Raises ApiError(400) if no projectId, ApiError(403) if not a member.
    """
    project_id = (
        ctx.get("path_params", {}).get("projectId")
        or ctx.get("body", {}).get("projectId")
        or ctx.get("query", {}).get("projectId")
    )

    if not project_id:
        raise ApiError(400, "Project ID required")

    user = ctx["user"]

    with DatabaseConnection() as db:
        member = db.fetchone(
            """
            SELECT project_role
            FROM project_members
            WHERE project_id = %s AND user_id = %s
            """,
            (project_id, user["id"]),
        )

    if not member:
        raise ApiError(403, "Project access denied")

    ctx["project"] = {
        "id": int(project_id),
        "role": member["project_role"],
    }


def require_project_member(ctx: dict):
    """
    Stricter variant used by comment routes — same logic, different error text.
    Also fetches project name.
    """
    project_id = ctx.get("path_params", {}).get("projectId")
    user = ctx["user"]

    if not project_id:
        raise ApiError(400, "Project ID is required")

    with DatabaseConnection() as db:
        member = db.fetchone(
            """
            SELECT pm.project_role, p.id AS project_id, p.name
            FROM project_members pm
            JOIN projects p ON p.id = pm.project_id
            WHERE pm.project_id = %s AND pm.user_id = %s
            """,
            (project_id, user["id"]),
        )

    if not member:
        raise ApiError(403, "Forbidden")

    ctx["project"] = {
        "id": member["project_id"],
        "role": member["project_role"],
        "name": member["name"],
    }
