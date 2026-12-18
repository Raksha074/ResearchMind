import asyncio
import json
import sqlite3
import uuid
from pathlib import Path
from typing import AsyncGenerator, Optional

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from backend.agents import run_research

app = FastAPI(title="ResearchMind API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://research-mind-zeta.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DB_PATH = Path(__file__).resolve().parent / "history.db"


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS sessions (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                mode TEXT DEFAULT 'simple',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL,
                query_text TEXT DEFAULT '',
                report TEXT DEFAULT '',
                sources_json TEXT DEFAULT '[]',
                query_type TEXT DEFAULT 'general',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (session_id) REFERENCES sessions(id) ON DELETE CASCADE
            )
            """
        )


def ensure_session(session_id: str, title: str, mode: str) -> None:
    clean_title = (title or "New Research").strip()
    if "[Attached File:" in clean_title:
        clean_title = clean_title.split("\n\n[Attached File:")[0].strip() or "Document Summary"
    clean_title = clean_title[:80]
    with sqlite3.connect(DB_PATH) as conn:
        existing = conn.execute(
            "SELECT id FROM sessions WHERE id = ?", (session_id,)
        ).fetchone()
        if not existing:
            conn.execute(
                "INSERT INTO sessions (id, title, mode) VALUES (?, ?, ?)",
                (session_id, clean_title, mode or "simple"),
            )
        else:
            conn.execute(
                "UPDATE sessions SET updated_at = CURRENT_TIMESTAMP, mode = ? WHERE id = ?",
                (mode or "simple", session_id),
            )


def save_message(
    session_id: str,
    role: str,
    query_text: str = "",
    report: str = "",
    sources: Optional[list] = None,
    query_type: str = "general",
) -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO messages (session_id, role, query_text, report, sources_json, query_type)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                session_id,
                role,
                query_text,
                report,
                json.dumps(sources or []),
                query_type,
            ),
        )


init_db()


class ResearchRequest(BaseModel):
    query: str
    mode: Optional[str] = "simple"
    session_id: Optional[str] = None


@app.get("/")
def root():
    return {"status": "ok", "service": "ResearchMind API"}


@app.get("/api/history")
def get_history():
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            """
            SELECT id, title, mode, created_at, updated_at
            FROM sessions
            ORDER BY updated_at DESC, created_at DESC
            LIMIT 30
            """
        ).fetchall()
    return {"history": [dict(r) for r in rows]}


@app.get("/api/history/{session_id}")
def get_session_messages(session_id: str):
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            """
            SELECT id, session_id, role, query_text, report, sources_json, query_type, created_at
            FROM messages
            WHERE session_id = ?
            ORDER BY id ASC
            """,
            (session_id,),
        ).fetchall()
    messages = []
    for r in rows:
        item = dict(r)
        try:
            item["sources"] = json.loads(item.pop("sources_json") or "[]")
        except Exception:
            item["sources"] = []
        messages.append(item)
    return {"session_id": session_id, "messages": messages}


@app.delete("/api/history/{session_id}")
def delete_session(session_id: str):
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("DELETE FROM messages WHERE session_id = ?", (session_id,))
        conn.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
    return {"status": "deleted", "session_id": session_id}


@app.delete("/api/history")
def clear_history():
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute("DELETE FROM messages")
        conn.execute("DELETE FROM sessions")
    return {"status": "cleared"}


@app.post("/api/research-stream")
async def research_stream(req: ResearchRequest):
    session_id = (req.session_id or "").strip() or str(uuid.uuid4())
    mode = req.mode or "simple"
    display_query = req.query.split("\n\n[Attached File:")[0].strip() or "Document Summary"

    ensure_session(session_id, display_query, mode)
    save_message(session_id, role="user", query_text=display_query)

    async def event_generator() -> AsyncGenerator[str, None]:
        loop = asyncio.get_event_loop()
        queue: asyncio.Queue[Optional[dict]] = asyncio.Queue()

        def emit(msg: str) -> None:
            loop.call_soon_threadsafe(
                queue.put_nowait, {"type": "status", "message": msg}
            )

        def worker() -> None:
            try:
                res = run_research(req.query, emit=emit, mode=mode)
                save_message(
                    session_id,
                    role="assistant",
                    query_text=display_query,
                    report=res.get("report", ""),
                    sources=res.get("sources", []),
                    query_type=res.get("query_type", "general"),
                )
                payload = dict(res)
                payload["session_id"] = session_id
                loop.call_soon_threadsafe(
                    queue.put_nowait, {"type": "result", "data": payload}
                )
            except Exception as e:
                loop.call_soon_threadsafe(
                    queue.put_nowait, {"type": "error", "message": str(e)}
                )
            finally:
                loop.call_soon_threadsafe(queue.put_nowait, None)

        loop.run_in_executor(None, worker)

        while True:
            item = await queue.get()
            if item is None:
                break
            yield f"data: {json.dumps(item)}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")