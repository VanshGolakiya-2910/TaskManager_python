"""
controllers/file_controller.py

Mirrors Node.js controllers/file.controller.js.
"""

import os
import mimetypes
from utils.response import success_response, send_json
from utils.api_error import ApiError
from services.file_service import (
    upload_file,
    delete_file,
    get_file_for_download,
    get_project_files,
    get_task_files,
)


def _get_file_from_ctx(ctx: dict) -> dict | None:
    files = ctx.get("files", {})
    return files.get("file")


# POST /api/v1/files/projects/:projectId/upload
# POST /api/v1/files/projects/:projectId/tasks/:taskId/upload
def upload_file_controller(handler, ctx: dict):
    params  = ctx.get("path_params", {})
    file    = _get_file_from_ctx(ctx)
    task_id = params.get("taskId")
    result  = upload_file(
        user=ctx["user"],
        project_id=int(params["projectId"]),
        task_id=int(task_id) if task_id else None,
        file=file,
    )
    send_json(handler, success_response(result, "File uploaded"), status=201)


# GET /api/v1/files/projects/:projectId
def get_project_files_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    files  = get_project_files(int(params["projectId"]))
    send_json(handler, success_response(files))


# GET /api/v1/files/projects/:projectId/tasks/:taskId
def get_task_files_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    files  = get_task_files(
        project_id=int(params["projectId"]),
        task_id=int(params["taskId"]),
    )
    send_json(handler, success_response(files))


# GET /api/v1/files/:fileId/download
def download_file_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    f      = get_file_for_download(int(params["fileId"]))

    if not os.path.exists(f["filepath"]):
        raise ApiError(404, "File not found on disk")

    mime, _ = mimetypes.guess_type(f["filename"])
    mime = mime or "application/octet-stream"

    with open(f["filepath"], "rb") as fh:
        data = fh.read()

    handler.send_response(200)
    handler.send_header("Content-Type", mime)
    handler.send_header("Content-Length", str(len(data)))
    handler.send_header(
        "Content-Disposition",
        f'attachment; filename="{f["filename"]}"',
    )
    handler.end_headers()
    handler.wfile.write(data)


# DELETE /api/v1/files/:fileId
def delete_file_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    delete_file(int(params["fileId"]))
    send_json(handler, success_response(None, "File deleted"))
