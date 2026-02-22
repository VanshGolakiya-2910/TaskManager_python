"""
utils/response.py — Standard JSON envelope.

Mirrors Node.js utils/ApiResponse.js:
  { success, statusCode, message, data }
"""

import json
import datetime
import decimal


class _Encoder(json.JSONEncoder):
    """Extend the default encoder to handle types returned by psycopg2."""
    def default(self, obj):
        if isinstance(obj, (datetime.datetime, datetime.date, datetime.time)):
            return obj.isoformat()
        if isinstance(obj, decimal.Decimal):
            return float(obj)
        if isinstance(obj, bytes):
            return obj.decode("utf-8", errors="replace")
        return super().default(obj)


def _dumps(payload) -> bytes:
    return json.dumps(payload, cls=_Encoder).encode("utf-8")


def success_response(data, message: str = "Success", status_code: int = 200) -> dict:
    return {
        "success": True,
        "statusCode": status_code,
        "message": message,
        "data": data,
    }


def error_response(message: str, status_code: int, errors=None) -> dict:
    return {
        "success": False,
        "statusCode": status_code,
        "message": message,
        "errors": errors or [],
        "data": None,
    }


def send_json(handler, payload: dict, status: int = 200, extra_headers: list = None):
    """
    Write a JSON response through an http.server request handler.

    extra_headers: list of (name, value) tuples for Set-Cookie etc.
    """
    body = _dumps(payload)
    handler.send_response(status)          # stdlib: only writes the status line
    handler._cors_headers()                # single source of CORS headers
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    if extra_headers:
        for name, value in extra_headers:
            handler.send_header(name, value)
    handler.end_headers()
    handler.wfile.write(body)
