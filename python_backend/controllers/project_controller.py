"""
controllers/project_controller.py

Mirrors Node.js controllers/project.controller.js.
"""

from utils.response import success_response, send_json
from utils.api_error import ApiError
from services.project_service import (
    create_project,
    add_project_member,
    remove_project_member,
    transfer_project_ownership,
    get_my_projects,
    get_project_members,
    get_project_details,
)


# POST /api/v1/projects/
def create_project_controller(handler, ctx: dict):
    body = ctx.get("body", {})
    result = create_project(user_id=ctx["user"]["id"], name=body.get("name", ""))
    send_json(handler, success_response(result, "Project created"), status=201)


# POST /api/v1/projects/:projectId/members
def add_project_member_controller(handler, ctx: dict):
    body   = ctx.get("body", {})
    params = ctx.get("path_params", {})
    if not body.get("userId") or not body.get("role"):
        raise ApiError(400, "userId and role required")
    add_project_member(
        project_id=int(params["projectId"]),
        target_user_id=int(body["userId"]),
        role=body["role"],
    )
    send_json(handler, success_response(None, "Member added"))


# DELETE /api/v1/projects/:projectId/members/:userId
def remove_project_member_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    remove_project_member(
        project_id=int(params["projectId"]),
        target_user_id=int(params["userId"]),
    )
    send_json(handler, success_response(None, "Member removed"))


# POST /api/v1/projects/:projectId/transfer
def transfer_ownership_controller(handler, ctx: dict):
    body   = ctx.get("body", {})
    params = ctx.get("path_params", {})
    if not body.get("newManagerId"):
        raise ApiError(400, "newManagerId required")
    transfer_project_ownership(
        project_id=int(params["projectId"]),
        new_manager_id=int(body["newManagerId"]),
    )
    send_json(handler, success_response(None, "Ownership transferred"))


# GET /api/v1/projects/my
def get_my_projects_controller(handler, ctx: dict):
    projects = get_my_projects(ctx["user"]["id"])
    send_json(handler, success_response(projects))


# GET /api/v1/projects/:projectId/members
def get_project_members_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    members = get_project_members(int(params["projectId"]))
    send_json(handler, success_response(members))


# GET /api/v1/projects/:projectId
def get_project_details_controller(handler, ctx: dict):
    params = ctx.get("path_params", {})
    project = get_project_details(int(params["projectId"]))
    send_json(handler, success_response(project))
