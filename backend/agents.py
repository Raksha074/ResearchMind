import os
import re
import time
import urllib.parse
from pathlib import Path
from typing import Callable, Dict, List, Optional

import requests
from ddgs import DDGS
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
# Pehle backend/.env check karega, nahi mili to root/.env
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")

GEMINI_API_KEY = (
    os.getenv("GEMINI_API_KEY", "").strip()
    or os.getenv("GOOGLE_API_KEY", "").strip()
)
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash").strip()

OPENROUTER_API_KEY = os.getenv("OPENROUTER_API_KEY", "").strip()
OPENROUTER_MODELS = [
    m.strip()
    for m in os.getenv(
        "OPENROUTER_MODELS",
        "meta-llama/llama-3.3-70b-instruct:free,qwen/qwen-2.5-72b-instruct:free,mistralai/mistral-small-3.1-24b-instruct:free",
    ).split(",")
    if m.strip()
]

STRICT_GROUNDING = (
    " STRICT RULES: "
    " STRICT RULES: "
    "1) Prioritize facts from the provided Web Research Context when available, and cite source numbers inline like [1], [2]. Do NOT invent URLs or fake citations. "
    "2) If the Web Research Context is empty, irrelevant, or lacks details for a section, do NOT write 'Not verified in sources.' — instead, briefly note '(based on general knowledge)' and give a clear, accurate factual answer. "
    "3) Zero fluff: no filler intros ('Sure, here is...'), no generic advice, no preachy closings. Start directly with the first ## heading. "
    "4) Finish every sentence completely."
)


_GREETINGS = {
    "hi", "hii", "hello", "hey", "heyy", "namaste",
    "good morning", "good afternoon", "good evening",
    "thanks", "thank you", "bye", "ok", "okay", "yo",
}


def _clean_search_query(query: str) -> str:
    q = (query or "").strip()
    if "[Attached File:" in q:
        q = q.split("\n\n[Attached File:")[0].strip()
    q = re.sub(r"\s+", " ", q)
    return q[:140]


def _is_simple_greeting(query: str) -> bool:
    q = re.sub(r"[^\w\s]", "", (query or "").lower()).strip()
    return q in _GREETINGS


def _extract_domain(url: str) -> str:
    try:
        return urllib.parse.urlparse(url).netloc.replace("www.", "")
    except Exception:
        return url


def fetch_web_sources(query: str, max_results: int = 5) -> List[Dict[str, str]]:
    clean_q = _clean_search_query(query)
    if not clean_q:
        return []
    sources: List[Dict[str, str]] = []
    seen_urls = set()
    try:
        with DDGS() as ddgs:
            results = list(ddgs.text(clean_q, max_results=max_results))
        for r in results:
            url = (r.get("href") or r.get("url") or "").strip()
            # Sirf valid http/https URLs allow karo (relative /go/v1/... skip)
            if not url or not url.startswith(("http://", "https://")) or url in seen_urls:
                continue
            seen_urls.add(url)
            sources.append(
                {
                    "title": (r.get("title") or _extract_domain(url)).strip(),
                    "url": url,
                    "snippet": (r.get("body") or "").strip(),
                    "source_type": "Web Source",
                    "domain": _extract_domain(url),
                }
            )
    except Exception as e:
        print(f"[fetch_web_sources warning] {e}")
    return sources


def fetch_youtube_link(query: str) -> str:
    clean_q = _clean_search_query(query)
    if not clean_q:
        return ""
    search_url = (
        f"https://www.youtube.com/results?search_query={urllib.parse.quote_plus(clean_q)}"
    )
    try:
        with DDGS() as ddgs:
            results = list(ddgs.text(f"{clean_q} site:youtube.com/watch", max_results=3))
        for r in results:
            href = (r.get("href") or r.get("url") or "").strip()
            if "youtube.com/watch" in href or "youtu.be/" in href:
                return href
    except Exception:
        pass
    return search_url


def _call_openrouter(
    system_prompt: str,
    user_prompt: str,
    max_tokens: int = 1800,
    temperature: float = 0.15,
) -> str:
    api_key = os.getenv("OPENROUTER_API_KEY", "").strip() or OPENROUTER_API_KEY
    if not api_key:
        return ""

    url = "https://openrouter.ai/api/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "HTTP-Referer": os.getenv(
            "FRONTEND_URL", "https://research-mind-zeta.vercel.app"
        ),
        "X-Title": "ResearchMind",
    }

    for model in OPENROUTER_MODELS:
        payload = {
            "model": model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        try:
            resp = requests.post(url, headers=headers, json=payload, timeout=(15, 90))
            if resp.status_code == 200:
                data = resp.json()
                choices = data.get("choices", [])
                if choices:
                    text = (choices[0].get("message", {}).get("content") or "").strip()
                    if text:
                        return text
            else:
                print(
                    f"[openrouter error] model={model} status={resp.status_code} body={resp.text[:200]}"
                )
        except Exception as e:
            print(f"[openrouter exception] model={model} error={e}")

    return ""


def _call_gemini(
    system_prompt: str,
    user_prompt: str,
    max_tokens: int = 1800,
    temperature: float = 0.15,
) -> str:
    api_key = (
        os.getenv("GEMINI_API_KEY", "").strip()
        or os.getenv("GOOGLE_API_KEY", "").strip()
        or GEMINI_API_KEY
    )
    if not api_key:
        print("[call_llm warning] GEMINI_API_KEY / GOOGLE_API_KEY is empty.")
        return ""

    model = os.getenv("GEMINI_MODEL", GEMINI_MODEL).strip() or "gemini-3.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
    payload = {
        "system_instruction": {"parts": [{"text": system_prompt}]},
        "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
        "generationConfig": {
            "temperature": temperature,
            "maxOutputTokens": max_tokens,
        },
    }

    for attempt in range(2):
        try:
            resp = requests.post(url, json=payload, timeout=(15, 90))
            if resp.status_code == 200:
                data = resp.json()
                candidates = data.get("candidates", [])
                if not candidates:
                    continue
                parts = candidates[0].get("content", {}).get("parts", [])
                text = "".join(p.get("text", "") for p in parts).strip()
                if text:
                    return text
            else:
                print(
                    f"[call_llm error] attempt={attempt + 1} status={resp.status_code} body={resp.text[:250]}"
                )
        except Exception as e:
            print(f"[call_llm exception] attempt={attempt + 1} error={e}")

        if attempt == 0:
            time.sleep(1.5)

    return ""


def call_llm(
    system_prompt: str,
    user_prompt: str,
    max_tokens: int = 1800,
    temperature: float = 0.15,
) -> str:
    # 1) Try OpenRouter (:free models) first if key is configured
    text = _call_openrouter(system_prompt, user_prompt, max_tokens, temperature)
    if text:
        return text

    # 2) Fallback to Gemini API
    return _call_gemini(system_prompt, user_prompt, max_tokens, temperature)


def plan_sub_queries(query: str, mode: str) -> List[str]:
    """Planner Agent: Breaks a complex query into 2-3 targeted search queries."""
    clean_q = _clean_search_query(query)
    if mode == "simple" or not clean_q:
        return [clean_q] if clean_q else []

    planner_prompt = (
        "You are a Search Planner Agent. Break the user query into exactly 3 concise, "
        "high-signal web search queries covering different angles. "
        "Return ONLY the 3 queries, one per line, with no numbering or extra text."
    )
    raw = call_llm(
        planner_prompt,
        f"Mode: {mode}\nQuery: {clean_q}",
        max_tokens=150,
        temperature=0.1,
    )
    if not raw:
        return [clean_q]

    lines = [
        re.sub(r"^[\-\d\.\)\s]+", "", line).strip()
        for line in raw.splitlines()
        if line.strip()
    ]
    unique_queries = [clean_q]
    for line in lines:
        if line and line.lower() not in {q.lower() for q in unique_queries}:
            unique_queries.append(line[:120])
    return unique_queries[:3]


def _build_system_prompt(mode: str) -> str:
    if mode == "report":
        return (
            "You are the Report Writer Agent of ResearchMind for business and tech decision-makers. "
            "Write a crisp, presentation-ready Markdown report using ## headings: "
            "Executive Summary, Verified Findings, Risks & Trade-offs, and Recommended Actions."
            + STRICT_GROUNDING
        )
    if mode == "deep":
        return (
            "You are the Deep Search Agent of ResearchMind. "
            "Write an evidence-backed, multi-angle Markdown analysis using ## headings. "
            "Compare conflicting viewpoints, highlight exact verified data/facts, and separate confirmed facts from gaps."
            + STRICT_GROUNDING
        )
    if mode == "tech":
        return (
            "You are the Tech Reviewer Agent of ResearchMind for software engineers. "
            "Write a concise technical brief in Markdown using ## headings: "
            "Architecture/Core Concept, Pros & Cons, Performance/Trade-offs, and Practical Takeaway."
            + STRICT_GROUNDING
        )
    return (
        "You are the Quick Brief Agent of ResearchMind. "
        "Give a direct, verified, easy-to-scan answer in Markdown using ## headings and short bullet points."
        + STRICT_GROUNDING
    )


def _fallback_report(query: str, sources: List[Dict[str, str]]) -> str:
    clean_q = _clean_search_query(query)
    bullets = []
    for s in sources[:2]:
        title = s.get("title", "Source")
        snippet = (s.get("snippet") or "").strip()
        short = (
            snippet[:220].rsplit(" ", 1)[0] + "..."
            if len(snippet) > 220
            else snippet
        )
        if short:
            bullets.append(f"- **{title}:** {short}")
        else:
            bullets.append(f"- **{title}:** {s.get('url', '')}")
    body = "\n".join(bullets) if bullets else "- No web snippets were available right now."
    return (
        f"## {clean_q}\n\n"
        "*(AI model is currently slow or rate-limited — showing a short summary from verified sources below.)*\n\n"
        f"{body}"
    )


def _linkify_citations(report: str, sources: List[Dict[str, str]]) -> str:
    """Converts plain [1], [2] citations into clean clickable Markdown links [1](url)."""
    if not report or not sources:
        return report

    def replace_match(match: re.Match) -> str:
        idx = int(match.group(1))
        if 1 <= idx <= len(sources):
            url = (sources[idx - 1].get("url") or "").strip()
            if url.startswith(("http://", "https://")):
                return f"[{idx}]({url})"
        return match.group(0)

    # Already-linked [1](...) ya nested [[1]] ko double-wrap hone se roko
    return re.sub(r"(?<!\[)\[(\d+)\](?!\()", replace_match, report)


def run_research(
    query: str,
    emit: Optional[Callable[[str], None]] = None,
    mode: str = "simple",
) -> Dict:
    def status(msg: str) -> None:
        if emit:
            emit(msg)

    clean_q = _clean_search_query(query)

    # Fast-path for simple greetings (no search, no LLM call)
    if _is_simple_greeting(clean_q):
        return {
            "report": (
                "## Hey! What should we research?\n\n"
                "Ask a tech, architecture, or business question and pick an agent "
                "(**Quick Brief**, **Report Writer**, **Deep Search**, or **Tech Reviewer**)."
            ),
            "sources": [],
            "query_type": mode or "simple",
        }

    # 1. Planner Agent
    status("Planner Agent: Breaking query into sub-queries...")
    sub_queries = plan_sub_queries(clean_q, mode)

    # 2. Searcher Agent (deduplicated multi-query search)
    status(f"Searcher Agent: Gathering sources across {len(sub_queries)} queries...")
    all_web_sources: List[Dict[str, str]] = []
    seen_urls = set()
    per_q = 4 if mode == "deep" else 3
    for sq in sub_queries:
        for src in fetch_web_sources(sq, max_results=per_q):
            url = src.get("url", "")
            if url and url not in seen_urls:
                seen_urls.add(url)
                all_web_sources.append(src)

    # Cap total context sources so LLM stays fast & doesn't time out
    all_web_sources = all_web_sources[:10]

    status("Finding a relevant YouTube video...")
    yt_url = fetch_youtube_link(clean_q)

    context_lines = []
    for idx, s in enumerate(all_web_sources, start=1):
        context_lines.append(
            f"[{idx}] {s.get('title', '')} ({s.get('url', '')})\n{s.get('snippet', '')}"
        )
    context_block = "\n\n".join(context_lines) or "No external snippets found."

    # 3. Writer Agent
    system_prompt = _build_system_prompt(mode)
    user_prompt = (
        f"User Query:\n{query}\n\n"
        f"Sub-queries Explored:\n" + "\n".join(f"- {q}" for q in sub_queries) + "\n\n"
        f"Web Research Context:\n{context_block}\n\n"
        "Write a well-structured, complete Markdown research report answering the user query."
    )

    status("Writer Agent: Synthesizing grounded report...")
    report = call_llm(system_prompt, user_prompt, max_tokens=1800, temperature=0.15)
    if not report:
        report = _fallback_report(query, all_web_sources)

    # Convert [1], [2] citations into clickable Markdown links
    report = _linkify_citations(report, all_web_sources)

    # UI ko clean rakhne ke liye total sirf 2 verified cards: 1 Web Source + 1 YouTube Video
    display_sources = all_web_sources[:1]
    if yt_url:
        display_sources.append(
            {
                "title": f"YouTube: {clean_q}",
                "url": yt_url,
                "snippet": "Video results and walkthroughs related to your query.",
                "source_type": "youtube",
                "domain": "youtube.com",
            }
        )
    elif len(all_web_sources) > 1:
        display_sources.append(all_web_sources[1])

    return {
        "report": report,
        "sources": display_sources,
        "query_type": mode or "simple",
    }