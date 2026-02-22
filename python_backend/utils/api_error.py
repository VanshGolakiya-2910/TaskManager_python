"""
utils/api_error.py — Mirrors Node.js utils/ApiError.js
"""


class ApiError(Exception):
    def __init__(self, status_code: int, message: str = "Something went wrong", errors=None):
        super().__init__(message)
        self.status_code = status_code
        self.message = message
        self.errors = errors or []
        self.success = False
        self.data = None
