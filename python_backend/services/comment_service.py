"""
services/comment_service.py

Port of Node.js services/comment.service.js.
Socket emit calls removed (Phase 5).
"""

from utils.api_error import ApiError
from database.connection import DatabaseConnection


def create_comment(user: dict, task_id: int, content: str) -> dict:
    with DatabaseConnection() as db:
        db.begin()
        try:
            task = db.fetchone(
                "SELECT project_id FROM tasks WHERE id = %s",
                (task_id,),
            )
            if not task:
                raise ApiError(404, "Task not found")

            row = db.execute_returning(
                """
                INSERT INTO comments (task_id, user_id, content)
                VALUES (%s, %s, %s)
                RETURNING id
                """,
                (task_id, user["id"], content),
            )

            db.commit()
        except Exception:
            db.rollback()
            raise

    return {
        "id": row["id"],
        "taskId": task_id,
        "userId": user["id"],
        "content": content,
        "projectId": task["project_id"],
    }


def get_task_comments(task_id: int) -> list:
    with DatabaseConnection() as db:
        task = db.fetchone(
            "SELECT project_id FROM tasks WHERE id = %s",
            (task_id,),
        )
        if not task:
            raise ApiError(404, "Task not found")

        rows = db.fetchall(
            """
            SELECT
              c.id,
              c.content,
              c.created_at,
              u.email AS author
            FROM comments c
            JOIN users u ON u.id = c.user_id
            WHERE c.task_id = %s
            ORDER BY c.created_at ASC
            """,
            (task_id,),
        )
    return rows
