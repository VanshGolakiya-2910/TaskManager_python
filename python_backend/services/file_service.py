"""
services/file_service.py

Port of Node.js services/file.service.js.
Socket emit calls removed (Phase 5).
multer file object → dict with { original_name, path, size } from request_parser.
"""

import os
from utils.api_error import ApiError
from database.connection import DatabaseConnection


def upload_file(user: dict, project_id: int, task_id, file: dict) -> dict:
    """
    file dict shape (from request_parser): { original_name, path, size, mimetype }
    """
    if not file:
        raise ApiError(400, "File is required")

    if task_id:
        with DatabaseConnection() as db:
            task = db.fetchone(
                "SELECT id FROM tasks WHERE id = %s AND project_id = %s",
                (task_id, project_id),
            )
        if not task:
            raise ApiError(404, "Task not found")

    with DatabaseConnection() as db:
        row = db.execute_returning(
            """
            INSERT INTO files (project_id, task_id, filename, filepath, uploaded_by)
            VALUES (%s, %s, %s, %s, %s)
            RETURNING id
            """,
            (project_id, task_id, file["original_name"], file["path"], user["id"]),
        )

    return {
        "id": row["id"],
        "filename": file["original_name"],
        "taskId": task_id,
    }


def delete_file(file_id: int):
    with DatabaseConnection() as db:
        f = db.fetchone(
            "SELECT id, filepath, project_id FROM files WHERE id = %s",
            (file_id,),
        )
        if not f:
            raise ApiError(404, "File not found")

        db.execute("DELETE FROM files WHERE id = %s", (file_id,))

    # Delete physical file safely
    try:
        os.unlink(f["filepath"])
    except OSError as e:
        print(f"[file] deletion warning: {e}")


def get_file_for_download(file_id: int) -> dict:
    with DatabaseConnection() as db:
        f = db.fetchone(
            "SELECT id, filename, filepath, project_id FROM files WHERE id = %s",
            (file_id,),
        )
    if not f:
        raise ApiError(404, "File not found")
    return f


def get_project_files(project_id: int) -> list:
    with DatabaseConnection() as db:
        rows = db.fetchall(
            """
            SELECT id, filename, task_id, uploaded_by, uploaded_at
            FROM files
            WHERE project_id = %s AND task_id IS NULL
            ORDER BY uploaded_at DESC
            """,
            (project_id,),
        )
    return rows


def get_task_files(project_id: int, task_id: int) -> list:
    with DatabaseConnection() as db:
        rows = db.fetchall(
            """
            SELECT id, filename, task_id, uploaded_by, uploaded_at
            FROM files
            WHERE project_id = %s AND task_id = %s
            ORDER BY uploaded_at DESC
            """,
            (project_id, task_id),
        )
    return rows
