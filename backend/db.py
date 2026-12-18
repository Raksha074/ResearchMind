import os
import json
import sqlite3
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), "researchmind.db")


def _conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with _conn() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                kind TEXT NOT NULL,          -- 'research' | 'code'
                title TEXT NOT NULL,
                mode TEXT DEFAULT '',
                payload TEXT NOT NULL,       -- full JSON result
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


def save_session(kind: str, title: str, mode: str, payload: dict) -> int:
    now = datetime.now().isoformat(timespec="seconds")
    with _conn() as conn:
        cur = conn.execute(
            "INSERT INTO sessions (kind, title, mode, payload, created_at) VALUES (?, ?, ?, ?, ?)",
            (kind, title[:200], mode, json.dumps(payload), now),
        )
        conn.commit()
        return cur.lastrowid


def list_sessions(kind: str | None = None, limit: int = 30) -> list[dict]:
    with _conn() as conn:
        if kind:
            rows = conn.execute(
                "SELECT id, kind, title, mode, created_at FROM sessions WHERE kind = ? ORDER BY id DESC LIMIT ?",
                (kind, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT id, kind, title, mode, created_at FROM sessions ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()
    return [dict(r) for r in rows]


def get_session(session_id: int) -> dict | None:
    with _conn() as conn:
        row = conn.execute(
            "SELECT id, kind, title, mode, payload, created_at FROM sessions WHERE id = ?",
            (session_id,),
        ).fetchone()
    if not row:
        return None
    item = dict(row)
    try:
        item["payload"] = json.loads(item["payload"])
    except Exception:
        item["payload"] = {}
    return item


def delete_session(session_id: int) -> bool:
    with _conn() as conn:
        cur = conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
        conn.commit()
        return cur.rowcount > 0