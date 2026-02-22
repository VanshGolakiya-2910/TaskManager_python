"""
database/connection.py — psycopg2 connection pool.

Replaces backend/src/config/db.js (mysql2 pool → psycopg2 ThreadedConnectionPool).
"""

import logging
import psycopg2
from psycopg2 import pool as pg_pool
from psycopg2.extras import RealDictCursor
import config

log = logging.getLogger("taskmanager")

_pool: pg_pool.ThreadedConnectionPool = None


def init_db():
    """Initialise the connection pool. Call once at server startup."""
    global _pool
    _pool = pg_pool.ThreadedConnectionPool(
        minconn=2,
        maxconn=10,
        host=config.DB_HOST,
        port=config.DB_PORT,
        dbname=config.DB_NAME,
        user=config.DB_USER,
        password=config.DB_PASSWORD,
    )
    log.info("Connected to PostgreSQL at %s:%s/%s", config.DB_HOST, config.DB_PORT, config.DB_NAME)


def get_conn():
    """Borrow a connection from the pool."""
    if _pool is None:
        raise RuntimeError("DB pool not initialised — call init_db() first")
    return _pool.getconn()


def release_conn(conn):
    """Return a connection to the pool."""
    if _pool and conn:
        _pool.putconn(conn)


class DatabaseConnection:
    """
    Context manager for a single DB connection.

    Usage:
        with DatabaseConnection() as db:
            rows = db.fetchall("SELECT * FROM users WHERE id = %s", (user_id,))
    """

    def __init__(self):
        self._conn = None
        self._cursor = None

    def __enter__(self):
        self._conn = get_conn()
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        if self._cursor:
            self._cursor.close()
        if exc_type:
            self._conn.rollback()
        release_conn(self._conn)
        return False  # re-raise exceptions

    def _cur(self):
        if not self._cursor or self._cursor.closed:
            self._cursor = self._conn.cursor(cursor_factory=RealDictCursor)
        return self._cursor

    # ── Query helpers ─────────────────────────────────────────────────────────

    def execute(self, sql: str, params=None):
        cur = self._cur()
        cur.execute(sql, params)
        self._conn.commit()
        return cur

    def fetchall(self, sql: str, params=None) -> list:
        cur = self._cur()
        cur.execute(sql, params)
        rows = cur.fetchall()
        return [dict(r) for r in rows]

    def fetchone(self, sql: str, params=None) -> dict | None:
        cur = self._cur()
        cur.execute(sql, params)
        row = cur.fetchone()
        return dict(row) if row else None

    def execute_returning(self, sql: str, params=None) -> dict | None:
        """Execute an INSERT/UPDATE … RETURNING … and return first row."""
        cur = self._cur()
        cur.execute(sql, params)
        self._conn.commit()
        row = cur.fetchone()
        return dict(row) if row else None

    def insert(self, sql: str, params=None) -> int:
        """Execute an INSERT RETURNING id and return the new id."""
        result = self.execute_returning(sql, params)
        return result["id"] if result else None

    def begin(self):
        self._conn.autocommit = False

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()
