"""
services/task_service.py

Port of Node.js services/task.service.js.
Socket emit calls removed (Phase 5 — no real-time).
"""

from utils.api_error import ApiError
from utils.task_rules import (
    can_transition,
    can_manage_task,
    can_update_status,
    VALID_STATUSES,
    VALID_PRIORITIES,
)
from database.connection import DatabaseConnection


# ── UPDATE TASK STATUS ────────────────────────────────────────────────────────

def update_task_status(user: dict, task_id: int, new_status: str) -> int:
    if new_status not in VALID_STATUSES:
        raise ApiError(400, f"Invalid status. Must be one of: {VALID_STATUSES}")

    with DatabaseConnection() as db:
        db.begin()
        try:
            task = db.fetchone(
                "SELECT status, assigned_to, project_id FROM tasks WHERE id = %s",
                (task_id,),
            )
            if not task:
                raise ApiError(404, "Task not found")

            is_assignee = task["assigned_to"] == user["id"]
            if not can_update_status(user["role"], is_assignee):
                raise ApiError(403, "Forbidden")

            if not can_transition(task["status"], new_status) and not can_manage_task(user["role"]):
                raise ApiError(400, "Invalid status transition")

            db.execute(
                "UPDATE tasks SET status = %s WHERE id = %s",
                (new_status, task_id),
            )

            db.execute(
                """
                INSERT INTO task_history
                  (task_id, action, old_value, new_value, changed_by)
                VALUES (%s, 'status_change', %s, %s, %s)
                """,
                (task_id, task["status"], new_status, user["id"]),
            )

            db.commit()
        except Exception:
            db.rollback()
            raise

    return task["project_id"]


# ── DELETE TASK ───────────────────────────────────────────────────────────────

def delete_task(user: dict, task_id: int) -> int:
    if not can_manage_task(user["role"]):
        raise ApiError(403, "Forbidden")

    with DatabaseConnection() as db:
        task = db.fetchone(
            "SELECT project_id FROM tasks WHERE id = %s",
            (task_id,),
        )
        if not task:
            raise ApiError(404, "Task not found")

        db.execute(
            "DELETE FROM tasks WHERE id = %s",
            (task_id,),
        )

    return task["project_id"]


# ── CREATE TASK ───────────────────────────────────────────────────────────────

def create_task(user: dict, project: dict, data: dict) -> dict:
    if not can_manage_task(user["role"]):
        raise ApiError(403, "Forbidden")

    if not data.get("title") or not data.get("assignedTo"):
        raise ApiError(400, "INVALID_TASK_DATA")

    with DatabaseConnection() as db:
        db.begin()
        try:
            row = db.execute_returning(
                """
                INSERT INTO tasks
                  (title, description, assigned_to, project_id, created_by, due_date)
                VALUES (%s, %s, %s, %s, %s, %s)
                RETURNING id
                """,
                (
                    data["title"],
                    data.get("description") or None,
                    data["assignedTo"],
                    project["id"],
                    user["id"],
                    data.get("dueDate") or None,
                ),
            )

            db.execute(
                """
                INSERT INTO task_history
                  (task_id, action, new_value, changed_by)
                VALUES (%s, 'created', 'backlog', %s)
                """,
                (row["id"], user["id"]),
            )

            db.commit()
        except Exception:
            db.rollback()
            raise

    return {"id": row["id"]}


# ── GET ALL PROJECT TASKS ─────────────────────────────────────────────────────

def get_all_project_tasks(project: dict) -> list:
    with DatabaseConnection() as db:
        rows = db.fetchall(
            """
            SELECT *
            FROM tasks
            WHERE project_id = %s
            ORDER BY
              CASE WHEN due_date IS NULL THEN 1 ELSE 0 END,
              due_date ASC,
              created_at DESC
            """,
            (project["id"],),
        )
    return rows


# ── GET MY ASSIGNED TASKS ─────────────────────────────────────────────────────

def get_my_assigned_tasks(user: dict, project: dict) -> list:
    with DatabaseConnection() as db:
        rows = db.fetchall(
            """
            SELECT *
            FROM tasks
            WHERE project_id = %s AND assigned_to = %s
            ORDER BY
              CASE WHEN due_date IS NULL THEN 1 ELSE 0 END,
              due_date ASC,
              created_at DESC
            """,
            (project["id"], user["id"]),
        )
    return rows


# ── GET TASK BY ID ────────────────────────────────────────────────────────────

def get_task_by_id(task_id: int, project_id: int) -> dict:
    with DatabaseConnection() as db:
        task = db.fetchone(
            """
            SELECT *
            FROM tasks
            WHERE id = %s AND project_id = %s
            """,
            (task_id, project_id),
        )
    if not task:
        raise ApiError(404, "Task not found")
    return task
