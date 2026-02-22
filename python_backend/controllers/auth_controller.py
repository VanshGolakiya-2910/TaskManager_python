"""
controllers/auth_controller.py

Mirrors Node.js controllers/auth.controller.js.
"""

from utils.response import success_response, error_response, send_json
from utils.api_error import ApiError
from utils.request_parser import build_set_cookie, build_clear_cookie
from services.auth_service import (
    register_user,
    login_user,
    refresh_access_token,
    logout_user,
    forgot_password_service,
    reset_password_service,
)
from config import REFRESH_TOKEN_TTL, ACCESS_TOKEN_TTL, COOKIE_HTTP_ONLY, COOKIE_SAME_SITE, COOKIE_SECURE


def _access_cookie(token: str) -> str:
    return build_set_cookie(
        "accessToken", token,
        max_age=ACCESS_TOKEN_TTL,
        http_only=COOKIE_HTTP_ONLY,
        same_site=COOKIE_SAME_SITE,
        secure=COOKIE_SECURE,
    )


def _refresh_cookie(token: str) -> str:
    return build_set_cookie(
        "refreshToken", token,
        max_age=REFRESH_TOKEN_TTL,
        http_only=COOKIE_HTTP_ONLY,
        same_site=COOKIE_SAME_SITE,
        secure=COOKIE_SECURE,
    )


# POST /api/v1/auth/register
def register(handler, ctx: dict):
    body = ctx.get("body", {})
    result = register_user(
        email=body.get("email", ""),
        password=body.get("password", ""),
        role=body.get("role", "member"),
    )
    extra = [("Set-Cookie", _refresh_cookie(result["refresh_token"]))]
    send_json(
        handler,
        success_response({"accessToken": result["access_token"]}, "Registered"),
        status=201,
        extra_headers=extra,
    )


# POST /api/v1/auth/login
def login(handler, ctx: dict):
    body = ctx.get("body", {})
    result = login_user(
        email=body.get("email", ""),
        password=body.get("password", ""),
    )
    extra = [
        ("Set-Cookie", _access_cookie(result["access_token"])),
        ("Set-Cookie", _refresh_cookie(result["refresh_token"])),
    ]
    send_json(
        handler,
        success_response({"accessToken": result["access_token"]}, "Logged in"),
        status=200,
        extra_headers=extra,
    )


# POST /api/v1/auth/refresh
def refresh_access_token_controller(handler, ctx: dict):
    result = refresh_access_token(ctx)
    extra = [("Set-Cookie", _access_cookie(result["access_token"]))]
    send_json(
        handler,
        success_response(
            {"accessToken": result["access_token"], "user": result["user"]},
        ),
        extra_headers=extra,
    )


# POST /api/v1/auth/logout
def logout(handler, ctx: dict):
    logout_user(ctx)
    extra = [
        ("Set-Cookie", build_clear_cookie("accessToken")),
        ("Set-Cookie", build_clear_cookie("refreshToken")),
    ]
    send_json(
        handler,
        success_response(None, "Logged out"),
        extra_headers=extra,
    )


# POST /api/v1/auth/forgot-password
def forgot_password(handler, ctx: dict):
    body = ctx.get("body", {})
    if not body.get("email"):
        raise ApiError(400, "Email required")
    result = forgot_password_service(email=body["email"])
    send_json(handler, success_response(result, result.get("message", "OK")))


# POST /api/v1/auth/reset-password
def reset_password(handler, ctx: dict):
    body = ctx.get("body", {})
    if not body.get("token") or not body.get("newPassword"):
        raise ApiError(400, "token and newPassword required")
    result = reset_password_service(token=body["token"], new_password=body["newPassword"])
    send_json(handler, success_response(result, result.get("message", "OK")))
