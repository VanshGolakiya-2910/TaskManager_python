"""
router.py — Manual URL router.

Converts Express-style paths to named-group regex patterns:
  /api/v1/projects/:projectId/members
  → /api/v1/projects/(?P<projectId>[^/]+)/members

Routes are matched in registration order.
"""

import re
from typing import Callable


class Route:
    def __init__(self, method: str, pattern: str, middlewares: list, controller: Callable):
        self.method      = method.upper()
        self.pattern     = re.compile(pattern + r"$")
        self.middlewares = middlewares
        self.controller  = controller

    def match(self, method: str, path: str):
        """Return (True, path_params_dict) or (False, None)."""
        if self.method != method.upper():
            return False, None
        # Strip query string for matching
        clean_path = path.split("?")[0]
        m = self.pattern.match(clean_path)
        if m:
            return True, m.groupdict()
        return False, None


class Router:
    def __init__(self):
        self._routes: list[Route] = []

    def _add(self, method: str, path: str, middlewares: list, controller: Callable):
        # Convert :param to named regex groups
        pattern = re.sub(r":([A-Za-z_][A-Za-z0-9_]*)", r"(?P<\1>[^/]+)", path)
        # Escape dots in fixed parts (not inside groups)
        self._routes.append(Route(method, pattern, middlewares, controller))

    def get(self, path: str, *args):
        middlewares, controller = args[:-1], args[-1]
        self._add("GET", path, list(middlewares), controller)

    def post(self, path: str, *args):
        middlewares, controller = args[:-1], args[-1]
        self._add("POST", path, list(middlewares), controller)

    def put(self, path: str, *args):
        middlewares, controller = args[:-1], args[-1]
        self._add("PUT", path, list(middlewares), controller)

    def patch(self, path: str, *args):
        middlewares, controller = args[:-1], args[-1]
        self._add("PATCH", path, list(middlewares), controller)

    def delete(self, path: str, *args):
        middlewares, controller = args[:-1], args[-1]
        self._add("DELETE", path, list(middlewares), controller)

    def dispatch(self, handler, ctx: dict) -> bool:
        """
        Try to match and dispatch the request.  Returns True if matched.
        Middlewares and controller may raise ApiError.
        """
        method = ctx["method"]
        path   = ctx["path"]

        for route in self._routes:
            matched, path_params = route.match(method, path)
            if matched:
                ctx["path_params"] = path_params or {}
                # Run middleware chain
                for mw in route.middlewares:
                    mw(ctx)
                # Run controller
                route.controller(handler, ctx)
                return True

        return False


# ── Build application router ──────────────────────────────────────────────────

from middlewares.auth_middleware import authenticate
from middlewares.role_middleware import authorize_roles
from middlewares.project_scope_middleware import project_scope, require_project_member

from controllers.auth_controller import (
    register,
    login,
    refresh_access_token_controller,
    logout,
    forgot_password,
    reset_password,
)
from controllers.user_controller import (
    get_me,
    get_all_users_controller,
    get_available_users_controller,
    create_user,
    update_profile_controller,
)
from controllers.project_controller import (
    create_project_controller,
    add_project_member_controller,
    remove_project_member_controller,
    transfer_ownership_controller,
    get_my_projects_controller,
    get_project_members_controller,
    get_project_details_controller,
)
from controllers.task_controller import (
    create_task_controller,
    update_task_status_controller,
    delete_task_controller,
    get_all_project_tasks_controller,
    get_my_assigned_tasks_controller,
    get_task_by_id_controller,
)
from controllers.comment_controller import (
    add_comment_controller,
    get_task_comments_controller,
)
from controllers.file_controller import (
    upload_file_controller,
    get_project_files_controller,
    get_task_files_controller,
    download_file_controller,
    delete_file_controller,
)


def build_router() -> Router:
    r = Router()

    # ── Auth ──────────────────────────────────────────────────────────────────
    r.post("/api/v1/auth/register",        register)
    r.post("/api/v1/auth/login",           login)
    r.post("/api/v1/auth/refresh",         refresh_access_token_controller)
    r.post("/api/v1/auth/logout",          logout)
    r.post("/api/v1/auth/forgot-password", forgot_password)
    r.post("/api/v1/auth/reset-password",  reset_password)

    # ── Users ─────────────────────────────────────────────────────────────────
    # ORDER MATTERS: /me and /available must come before /:userId catch-alls
    r.get("/api/v1/users/me",
          authenticate, get_me)
    r.get("/api/v1/users/available",
          authenticate, authorize_roles("manager", "project_manager"), get_available_users_controller)
    r.get("/api/v1/users",
          authenticate, authorize_roles("manager", "project_manager"), get_all_users_controller)
    r.post("/api/v1/users/create",
           authenticate, authorize_roles("manager", "project_manager"), create_user)
    r.put("/api/v1/users/me",
          authenticate, update_profile_controller)

    # ── Projects ──────────────────────────────────────────────────────────────
    # /my before /:projectId
    r.get("/api/v1/projects/my",
          authenticate, get_my_projects_controller)
    r.post("/api/v1/projects",
           authenticate, authorize_roles("manager", "project_manager"), create_project_controller)
    r.get("/api/v1/projects/:projectId/members",
          authenticate, project_scope, get_project_members_controller)
    r.post("/api/v1/projects/:projectId/members",
           authenticate, project_scope, add_project_member_controller)
    r.delete("/api/v1/projects/:projectId/members/:userId",
             authenticate, project_scope, remove_project_member_controller)
    r.post("/api/v1/projects/:projectId/transfer",
           authenticate, project_scope, transfer_ownership_controller)
    r.get("/api/v1/projects/:projectId",
          authenticate, project_scope, get_project_details_controller)

    # ── Tasks ─────────────────────────────────────────────────────────────────
    # /my must come before /:taskId
    r.get("/api/v1/tasks/project/:projectId/my",
          authenticate, project_scope, get_my_assigned_tasks_controller)
    r.post("/api/v1/tasks/project/:projectId",
           authenticate, project_scope, create_task_controller)
    r.patch("/api/v1/tasks/project/:projectId/:taskId/status",
            authenticate, project_scope, update_task_status_controller)
    r.delete("/api/v1/tasks/project/:projectId/:taskId",
             authenticate, project_scope, delete_task_controller)
    r.get("/api/v1/tasks/project/:projectId",
          authenticate, project_scope, get_all_project_tasks_controller)
    r.get("/api/v1/tasks/project/:projectId/:taskId",
          authenticate, project_scope, get_task_by_id_controller)

    # ── Comments ──────────────────────────────────────────────────────────────
    r.post("/api/v1/comments/projects/:projectId/tasks/:taskId",
           authenticate, project_scope, require_project_member, add_comment_controller)
    r.get("/api/v1/comments/projects/:projectId/tasks/:taskId",
          authenticate, project_scope, require_project_member, get_task_comments_controller)

    # ── Files ─────────────────────────────────────────────────────────────────
    r.post("/api/v1/files/projects/:projectId/tasks/:taskId/upload",
           authenticate, project_scope, upload_file_controller)
    r.post("/api/v1/files/projects/:projectId/upload",
           authenticate, project_scope, upload_file_controller)
    r.get("/api/v1/files/projects/:projectId/tasks/:taskId",
          authenticate, project_scope, get_task_files_controller)
    r.get("/api/v1/files/projects/:projectId",
          authenticate, project_scope, get_project_files_controller)
    r.get("/api/v1/files/:fileId/download",
          authenticate, download_file_controller)
    r.delete("/api/v1/files/:fileId",
             authenticate, delete_file_controller)

    return r
