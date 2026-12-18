# 🧠 ResearchMind — Multi-Agent AI Research & Coding Studio

An end-to-end **multi-agent research system** and **interactive AI Coding Studio** built with **FastAPI**, **React/Next.js**, and free-tier APIs. ResearchMind automates deep web/academic research with a critic-rewrite feedback loop, generates voice briefs & PowerPoint decks, audits uploaded documents, and builds live, multi-file web apps with real media and smooth animations.

---

## ✨ Key Features

### 🔬 Multi-Agent Research Engine
- **Autonomous Query Planning:** Breaks complex topics into targeted search queries.
- **Multi-Source Retrieval:** Searches **DuckDuckGo** (or **Tavily** if configured), **arXiv** research papers, and **Wikipedia**, then scrapes top pages in parallel.
- **Critic & Rewrite Loop:** A dedicated Critic agent scores the generated report; if the score is below `7/10`, a Rewrite agent automatically refines the output using structured feedback.
- **Follow-Up Q&A:** Ask contextual questions grounded in the generated report and scraped sources.

### 🎨 AI Coding Studio
- **Live Interactive Preview:** Generates complete, multi-file websites with an instant live preview and fullscreen toggle.
- **Reference Cloning (`+ Ref`):** Upload a screenshot or reference image to generate matching layouts and styling.
- **Dynamic Media Pipeline:** Automatically integrates real HD stock photos via **DuckDuckGo** (with optional **Pexels API** support) and custom AI artwork via **Pollinations.ai**—zero mandatory image API keys required.
- **Animation Auto-Trigger:** Automatically loads **GSAP / ScrollTrigger** and **Three.js** CDNs when prompted for scroll animations or 3D effects.
- **One-Click ZIP Export & History:** Download generated projects as a clean `.zip` archive; chat history persists via local storage/SQLite.

### 🎙️ Multimodal Tools
- **Document Audit:** Upload PDFs, docs, or images and ask targeted questions.
- **Voice-to-Text & Audio Briefs:** Transcribe voice prompts and export spoken `.mp3` summaries of research reports.
- **Presentation Generator:** Export structured research briefs directly to downloadable **PowerPoint (`.pptx`)** decks.
- **Custom Image Generator:** Dedicated `/api/image` endpoint powered by **Pollinations.ai** for fast, watermark-free custom visuals.

---

## 🛠️ Tech Stack

- **Backend:** Python, FastAPI, Uvicorn, Pydantic
- **Frontend:** Next.js / React, TypeScript, Tailwind CSS
- **Search & Scraping:** DuckDuckGo (`ddgs`), Tavily (optional), arXiv, Wikipedia, BeautifulSoup4
- **Media & Export:** Pollinations.ai, Pexels API (optional), python-pptx, TTS/STT
- **Package Management:** `uv` / `pip`

---

## 📂 Project Structure

```text
Multi-agent-research-system/
├── backend/
│   ├── api.py          # FastAPI routes (research, code studio, media, audio, pptx)
│   ├── agents.py       # Planner, Writer, Critic, Rewriter, and Coding Studio agents
│   ├── tools.py        # Web/arXiv/Wiki search, scraping, image/video pipelines
│   ├── .env            # Environment variables (not committed)
│   └── requirements.txt
├── frontend/           # Next.js / React UI (Research dashboard & Coding Studio)
└── README.md