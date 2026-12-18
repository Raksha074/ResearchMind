# ✦ ResearchMind

A multi-agent AI research platform built for **tech professionals and business founders**. It turns complex questions into concise, strictly grounded, presentation-ready briefs using a **Planner → Searcher → Writer** pipeline, real-time SSE streaming, clickable inline citations, and 1-click slide export.

---

## Architecture

```mermaid
flowchart LR
    U[User / Next.js UI] -->|POST /api/research-stream| API[FastAPI SSE Backend]
    API --> G{Greeting Fast-Path?}
    G -->|Yes| R1[Instant Reply - 0 LLM Calls]
    G -->|No| P[Planner Agent: Sub-query Decomposition]
    P --> S[Searcher Agent: Deduplicated Web + YouTube]
    S --> W[Writer Agent: Grounded Synthesis + Linkified Citations]
    W --> DB[(SQLite Session History)]
    W -->|SSE Stream + 2 Clean Source Cards| U
```

---

## Key Features

- **True Multi-Agent Pipeline:** Separates query planning (`plan_sub_queries`), deduplicated multi-query web retrieval (`ddgs`), and grounded report synthesis into distinct stages.
- **4 Specialized Agents:** Switch cleanly via the dropdown between:
  - **Quick Brief** — Fast, scannable answers with short bullet points
  - **Report Writer** — Presentation-ready executive briefs (`Executive Summary`, `Verified Findings`, `Risks & Trade-offs`, `Recommended Actions`)
  - **Deep Search** — Multi-angle evidence analysis comparing viewpoints and gaps
  - **Tech Reviewer** — Engineering-focused breakdown (`Architecture`, `Pros & Cons`, `Performance`, `Practical Takeaway`)
- **Strict Grounding & Clickable Citations:** Enforces zero-fluff rules at low temperature (`0.15`) and automatically converts inline `[1]`, `[2]` citations into clickable Markdown links pointing to verified source URLs.
- **Clean 2-Source UI:** Feeds up to 10 verified web sources to the LLM for accuracy while displaying only **2 uncluttered cards** (1 Web Source + 1 YouTube Video).
- **Fast-Path & Resilient Fallbacks:** Instant replies for simple greetings (skipping search & LLM calls), increased `90s` request timeout, and crisp 2-line fallback summaries if an upstream API slows down.
- **Built-in Productivity Tools:** Real-time SSE progress updates, SQLite persistent chat history, file upload context (`.txt`, `.md`, `.csv`, `.json`, `.pdf`), voice input (SVG mic), audio playback, and **1-click HTML Slides / PPT export**.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | Next.js (App Router), React, TypeScript, Tailwind CSS |
| **Backend** | Python, FastAPI, Uvicorn, Requests, DuckDuckGo Search (`ddgs`) |
| **AI & Streaming** | Google Gemini API, Server-Sent Events (SSE) |
| **Storage** | SQLite (session & message persistence) |

---

## Project Structure

```text
ResearchMind/
├── backend/
│   ├── agents.py        # Planner, Searcher, Writer agents + grounding & citation linkifier
│   ├── api.py           # FastAPI endpoints, SSE streaming, SQLite history
│   └── requirements.txt
└── frontend/
    └── src/
        ├── app/
        │   └── page.tsx # Main UI, agent dropdown, voice, file upload, slide export
        ├── components/
        │   └── ReportView.tsx
        └── lib/
            └── api.ts   # SSE stream client
```

---

## Local Setup

```bash
git clone [https://github.com/Raksha074/ResearchMind.git](https://github.com/Raksha074/ResearchMind.git)
cd ResearchMind
```

### 1. Backend
```bash
cd backend
pip install -r requirements.txt
```
Create a `.env` file inside `backend/`:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
```
Run the server:
```bash
uvicorn api:app --reload
```

### 2. Frontend
```bash
cd ../frontend
npm install
```
*(Optional)* Create `.env.local` inside `frontend/`:
```env
NEXT_PUBLIC_API_URL=[http://127.0.0.1:8000](http://127.0.0.1:8000)
```
Run the dev server:
```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

---

## Built By

**Raksha Narware** — Full-Stack & AI Engineer  
[GitHub](https://github.com/Raksha074)