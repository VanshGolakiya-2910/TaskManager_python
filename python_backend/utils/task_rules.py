"""
utils/task_rules.py — Task status transition rules.

Direct port of Node.js utils/taskRules.js.
"""

STATUS_FLOW = {
    "backlog":     ["todo"],
    "todo":        ["in_progress"],
    "in_progress": ["blocked", "in_review"],
    "blocked":     ["in_progress"],
    "in_review":   ["done", "in_progress"],
    "done":        [],
}

VALID_STATUSES  = list(STATUS_FLOW.keys())
VALID_PRIORITIES = ["low", "medium", "high", "critical"]


def can_transition(from_status: str, to_status: str) -> bool:
    return to_status in STATUS_FLOW.get(from_status, [])


def can_manage_task(role: str) -> bool:
    return role in ("manager", "project_manager")


def can_update_status(role: str, is_assignee: bool) -> bool:
    return is_assignee or can_manage_task(role)
