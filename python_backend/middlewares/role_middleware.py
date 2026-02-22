"""
middlewares/role_middleware.py

Mirrors Node.js middlewares/role.middleware.js (authorizeRoles).
"""

from utils.api_error import ApiError


def authorize_roles(*allowed_roles):
    """
    Returns a middleware function that enforces role-based access.

    Usage:
        authorize_roles("manager", "project_manager")(ctx)
    """
    def _middleware(ctx: dict):
        user = ctx.get("user")
        if not user:
            raise ApiError(401, "Unauthorized")
        if user["role"] not in allowed_roles:
            raise ApiError(403, "Forbidden: insufficient permissions")

    return _middleware
