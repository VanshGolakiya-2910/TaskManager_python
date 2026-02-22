"""
controllers/user_controller.py

Mirrors Node.js controllers/user.controller.js.
"""

from utils.response import success_response, send_json
from utils.api_error import ApiError
from services.user_service import (
    get_current_user,
    get_all_users,
    get_available_users,
    create_user_by_manager,
    update_profile,
)


# GET /api/v1/users/me
def get_me(handler, ctx: dict):
    user = get_current_user(ctx["user"]["id"])
    send_json(handler, success_response(user))


# GET /api/v1/users/
def get_all_users_controller(handler, ctx: dict):
    users = get_all_users(ctx["user"])
    send_json(handler, success_response(users))


# GET /api/v1/users/available
def get_available_users_controller(handler, ctx: dict):
    users = get_available_users(ctx["user"])
    send_json(handler, success_response(users))


# POST /api/v1/users/create
def create_user(handler, ctx: dict):
    body = ctx.get("body", {})
    if not body.get("email") or not body.get("role"):
        raise ApiError(400, "email and role required")
    result = create_user_by_manager(ctx["user"], body["email"], body["role"])
    send_json(handler, success_response(result, "User created"), status=201)


# PUT /api/v1/users/me
def update_profile_controller(handler, ctx: dict):
    body = ctx.get("body", {})
    result = update_profile(ctx["user"]["id"], body)
    send_json(handler, success_response(result, "Profile updated"))
