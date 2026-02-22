"""
utils/request_parser.py

Parses raw HTTP request data from Python's http.server handler into
a dict-based Request context that mirrors Express req.body / req.params /
req.cookies / req.files.
"""

import json
import cgi
import http.cookies
import urllib.parse
import io
import os
import uuid
from pathlib import Path
from config import UPLOAD_DIR, MAX_UPLOAD_BYTES


def parse_cookies(raw_cookie_header: str) -> dict:
    """Parse the Cookie: header into a plain dict."""
    if not raw_cookie_header:
        return {}
    c = http.cookies.SimpleCookie()
    try:
        c.load(raw_cookie_header)
    except Exception:
        return {}
    return {k: v.value for k, v in c.items()}


def build_set_cookie(name: str, value: str, max_age: int = None,
                     http_only: bool = True, same_site: str = "Lax",
                     secure: bool = False, path: str = "/") -> str:
    """Build a Set-Cookie header value."""
    parts = [f"{name}={value}"]
    if path:
        parts.append(f"Path={path}")
    if max_age is not None:
        parts.append(f"Max-Age={max_age}")
    if http_only:
        parts.append("HttpOnly")
    if secure:
        parts.append("Secure")
    parts.append(f"SameSite={same_site}")
    return "; ".join(parts)


def build_clear_cookie(name: str, path: str = "/") -> str:
    """Build a Set-Cookie header that clears a cookie."""
    return f"{name}=; Path={path}; Max-Age=0; HttpOnly; SameSite=Lax"


def parse_query_string(path: str) -> dict:
    """Extract query string parameters from a URL path."""
    if "?" in path:
        _, qs = path.split("?", 1)
        return dict(urllib.parse.parse_qsl(qs))
    return {}


def parse_body(handler) -> tuple:
    """
    Parse request body based on Content-Type.

    Returns (body_dict, files_dict).
    - body_dict: parsed JSON fields or form fields
    - files_dict: {field_name: {filename, path, original_name, size}}
    """
    content_length = int(handler.headers.get("Content-Length", 0) or 0)
    content_type   = handler.headers.get("Content-Type", "")

    if content_length > MAX_UPLOAD_BYTES and "multipart" not in content_type:
        raise ValueError("Request body too large")

    if content_length == 0 and "multipart" not in content_type:
        return {}, {}

    if "application/json" in content_type:
        raw = handler.rfile.read(content_length)
        try:
            return json.loads(raw.decode("utf-8")), {}
        except json.JSONDecodeError:
            return {}, {}

    if "multipart/form-data" in content_type:
        return _parse_multipart(handler, content_type, content_length)

    if "application/x-www-form-urlencoded" in content_type:
        raw = handler.rfile.read(content_length)
        return dict(urllib.parse.parse_qsl(raw.decode("utf-8"))), {}

    return {}, {}


def _parse_multipart(handler, content_type: str, content_length: int) -> tuple:
    """Handle multipart/form-data (file uploads)."""
    # Read raw body bytes
    raw = handler.rfile.read(content_length) if content_length > 0 else handler.rfile.read()

    # Wrap into a fake environment for cgi.FieldStorage
    environ = {
        "REQUEST_METHOD": "POST",
        "CONTENT_TYPE": content_type,
        "CONTENT_LENGTH": str(len(raw)),
    }

    fs = cgi.FieldStorage(
        fp=io.BytesIO(raw),
        environ=environ,
        keep_blank_values=True,
    )

    body   = {}
    files  = {}
    upload_path = Path(UPLOAD_DIR)
    upload_path.mkdir(parents=True, exist_ok=True)

    for key in fs.keys():
        item = fs[key]
        if isinstance(item, list):
            item = item[0]  # take first if multiple

        if item.filename:
            # It's a file field
            ext      = Path(item.filename).suffix
            saved_as = upload_path / f"{uuid.uuid4().hex}{ext}"
            data     = item.file.read()
            saved_as.write_bytes(data)
            files[key] = {
                "original_name": item.filename,
                "path": str(saved_as),
                "size": len(data),
                "mimetype": item.type or "application/octet-stream",
            }
        else:
            body[key] = item.value

    return body, files
