"""
controllers/comment_controller.py

Mirrors Node.js controllers/comment.controller.js.
"""

from utils.response import success_response, send_json
from utils.api_error import ApiError
from services.comment_service import create_comment, get_task_comments


# POST /api/v1/comments/projects/:projectId/tasks/:taskId
def add_comment_controller(handler, ctx: dict):
    params  = ctx.get("path_params", {})
    body    = ctx.get("body", {})
    content = body.get("content", "").strip()
    if not content:
        raise ApiError(400, "content required")
    result = create_comment(
        user=ctx["user"],
        task_id=int(params["taskId"]),
        content=content,
    )
    send_json(handler, success_response(result, "Comment added"), status=201)


# GET /api/v1/comments/projects/:projectId/tasks/:taskId
def get_task_comments_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    rows   = get_task_comments(task_id=int(params["taskId"]))
    send_json(handler, success_response(rows))
