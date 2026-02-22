"""
controllers/task_controller.py

Mirrors Node.js controllers/task.controller.js.
"""

from utils.response import success_response, send_json
from utils.api_error import ApiError
from services.task_service import (
    create_task,
    update_task_status,
    delete_task,
    get_all_project_tasks,
    get_my_assigned_tasks,
    get_task_by_id,
)


# POST /api/v1/tasks/project/:projectId
def create_task_controller(handler, ctx: dict):
    result = create_task(
        user=ctx["user"],
        project=ctx["project"],
        data=ctx.get("body", {}),
    )
    send_json(handler, success_response(result, "Task created"), status=201)


# PATCH /api/v1/tasks/project/:projectId/:taskId/status
def update_task_status_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    body   = ctx.get("body", {})
    if "status" not in body:
        raise ApiError(400, "status required")
    update_task_status(
        user=ctx["user"],
        task_id=int(params["taskId"]),
        new_status=body["status"],
    )
    send_json(handler, success_response(None, "Task status updated"))


# DELETE /api/v1/tasks/project/:projectId/:taskId
def delete_task_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    delete_task(user=ctx["user"], task_id=int(params["taskId"]))
    send_json(handler, success_response(None, "Task deleted"))


# GET /api/v1/tasks/project/:projectId
def get_all_project_tasks_controller(handler, ctx: dict):
    tasks = get_all_project_tasks(project=ctx["project"])
    send_json(handler, success_response(tasks))


# GET /api/v1/tasks/project/:projectId/my
def get_my_assigned_tasks_controller(handler, ctx: dict):
    tasks = get_my_assigned_tasks(user=ctx["user"], project=ctx["project"])
    send_json(handler, success_response(tasks))


# GET /api/v1/tasks/project/:projectId/:taskId
def get_task_by_id_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    task   = get_task_by_id(
        task_id=int(params["taskId"]),
        project_id=ctx["project"]["id"],
    )
    send_json(handler, success_response(task))
