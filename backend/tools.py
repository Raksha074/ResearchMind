import re
import xml.etree.ElementTree as ET
from typing import Dict, List, Any
from urllib.parse import urlparse

import requests
from bs4 import BeautifulSoup
from ddgs import DDGS

DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    )
}


def get_domain(url: str) -> str:
    """Extract clean domain name from a URL."""
    try:
        netloc = urlparse(url).netloc.lower()
        return netloc.replace("www.", "")
    except Exception:
        return "source"


def search_web(query: str, max_results: int = 5) -> List[Dict[str, str]]:
    """Search the web using DuckDuckGo and return clean structured results."""
    results: List[Dict[str, str]] = []
    try:
        with DDGS() as ddgs:
            raw = ddgs.text(query, max_results=max_results) or []
            for item in raw:
                url = item.get("href") or item.get("url") or ""
                if not url:
                    continue
                results.append(
                    {
                        "title": (item.get("title") or "Untitled").strip(),
                        "url": url,
                        "domain": get_domain(url),
                        "snippet": (item.get("body") or "").strip(),
                        "source_type": "web",
                    }
                )
    except Exception as e:
        print(f"[search_web error] {e}")
    return results


def search_arxiv(query: str, max_results: int = 3) -> List[Dict[str, str]]:
    """Fetch recent academic/technical papers from arXiv."""
    results: List[Dict[str, str]] = []
    try:
        url = (
            "https://export.arxiv.org/api/query"
            f"?search_query=all:{requests.utils.quote(query)}"
            f"&start=0&max_results={max_results}&sortBy=relevance"
        )
        resp = requests.get(url, timeout=5, headers=DEFAULT_HEADERS)
        if resp.status_code != 200:
            return results

        root = ET.fromstring(resp.content)
        ns = {"atom": "http://www.w3.org/2005/Atom"}
        for entry in root.findall("atom:entry", ns):
            title = (entry.findtext("atom:title", default="", namespaces=ns) or "").strip()
            summary = (entry.findtext("atom:summary", default="", namespaces=ns) or "").strip()
            link = (entry.findtext("atom:id", default="", namespaces=ns) or "").strip()
            if not link:
                continue
            results.append(
                {
                    "title": re.sub(r"\s+", " ", title),
                    "url": link,
                    "domain": "arxiv.org",
                    "snippet": re.sub(r"\s+", " ", summary)[:350],
                    "source_type": "arxiv",
                }
            )
    except Exception as e:
        print(f"[search_arxiv error] {e}")
    return results


def search_wikipedia(query: str) -> Dict[str, str]:
    """Fetch a concise Wikipedia summary for definitions/general concepts."""
    try:
        search_url = "https://en.wikipedia.org/w/api.php"
        params = {
            "action": "query",
            "list": "search",
            "srsearch": query,
            "format": "json",
            "srlimit": 1,
        }
        r = requests.get(search_url, params=params, timeout=4, headers=DEFAULT_HEADERS)
        if r.status_code != 200:
            return {}
        hits = r.json().get("query", {}).get("search", [])
        if not hits:
            return {}

        title = hits[0]["title"]
        summary_url = (
            f"https://en.wikipedia.org/api/rest_v1/page/summary/"
            f"{requests.utils.quote(title.replace(' ', '_'))}"
        )
        s = requests.get(summary_url, timeout=4, headers=DEFAULT_HEADERS)
        if s.status_code != 200:
            return {}
        data = s.json()
        page_url = data.get("content_urls", {}).get("desktop", {}).get("page", "")
        return {
            "title": data.get("title", title),
            "url": page_url,
            "domain": "wikipedia.org",
            "snippet": (data.get("extract") or "")[:600],
            "source_type": "wiki",
        }
    except Exception as e:
        print(f"[search_wikipedia error] {e}")
        return {}


def scrape_url(url: str, max_chars: int = 2500, timeout: int = 3) -> str:
    """Fast URL scraper with strict 3s timeout so slow sites never block research."""
    try:
        resp = requests.get(url, timeout=timeout, headers=DEFAULT_HEADERS)
        if resp.status_code != 200:
            return ""
        soup = BeautifulSoup(resp.text, "html.parser")
        for tag in soup(["script", "style", "nav", "footer", "header", "noscript", "svg"]):
            tag.decompose()
        text = re.sub(r"\s+", " ", soup.get_text(separator=" ", strip=True))
        return text[:max_chars]
    except Exception:
        return ""


def fetch_youtube_link(query: str) -> Dict[str, str]:
    """Fetch 1 top relevant YouTube video link for a topic using DuckDuckGo."""
    try:
        with DDGS() as ddgs:
            # Prefer DDGS video search first
            vids = list(ddgs.videos(query, max_results=5) or [])
            for v in vids:
                url = v.get("content") or v.get("url") or ""
                if "youtube.com/watch" in url or "youtu.be/" in url:
                    return {
                        "title": (v.get("title") or f"{query} — YouTube").strip(),
                        "url": url,
                        "domain": "youtube.com",
                        "source_type": "youtube",
                    }

            # Fallback to site:youtube.com text search
            hits = list(ddgs.text(f"site:youtube.com/watch {query}", max_results=3) or [])
            for h in hits:
                url = h.get("href") or ""
                if "youtube.com/watch" in url or "youtu.be/" in url:
                    return {
                        "title": (h.get("title") or f"{query} — YouTube").strip(),
                        "url": url,
                        "domain": "youtube.com",
                        "source_type": "youtube",
                    }
    except Exception as e:
        print(f"[fetch_youtube_link error] {e}")
    return {}


def search_images(query: str, max_results: int = 4) -> List[Dict[str, str]]:
    """Fetch real HD images via DuckDuckGo (bypasses Pollinations 45s rate limit)."""
    images: List[Dict[str, str]] = []
    try:
        with DDGS() as ddgs:
            raw = ddgs.images(query, max_results=max_results) or []
            for item in raw:
                img_url = item.get("image") or ""
                if not img_url:
                    continue
                images.append(
                    {
                        "title": (item.get("title") or query).strip(),
                        "image": img_url,
                        "thumbnail": item.get("thumbnail") or img_url,
                        "source": item.get("url") or "",
                    }
                )
    except Exception as e:
        print(f"[search_images error] {e}")
    return images


def fetch_github_profile(username: str) -> Dict[str, Any]:
    """Fetch public GitHub profile and top non-fork repositories for portfolio generation."""
    clean_user = username.strip().lstrip("@").rstrip("/").split("/")[-1]
    if not clean_user:
        return {"error": "Invalid GitHub username."}

    headers = {
        "Accept": "application/vnd.github.v3+json",
        "User-Agent": "ResearchMind-Portfolio-Builder",
    }

    try:
        user_resp = requests.get(
            f"https://api.github.com/users/{clean_user}",
            headers=headers,
            timeout=8,
        )
        if user_resp.status_code == 404:
            return {"error": f"GitHub user '{clean_user}' not found."}
        if user_resp.status_code != 200:
            return {"error": f"GitHub API returned status {user_resp.status_code}."}

        user = user_resp.json()

        repos_resp = requests.get(
            f"https://api.github.com/users/{clean_user}/repos?sort=updated&per_page=20",
            headers=headers,
            timeout=8,
        )
        repos_raw = repos_resp.json() if repos_resp.status_code == 200 else []

        repos: List[Dict[str, Any]] = []
        language_counts: Dict[str, int] = {}
        total_stars = 0

        for r in repos_raw:
            if r.get("fork"):
                continue
            lang = r.get("language") or "Code"
            stars = int(r.get("stargazers_count", 0))
            total_stars += stars
            if lang != "Code":
                language_counts[lang] = language_counts.get(lang, 0) + 1

            repos.append(
                {
                    "name": r.get("name") or "",
                    "description": r.get("description") or "No description provided.",
                    "language": lang,
                    "stars": stars,
                    "url": r.get("html_url") or "",
                    "homepage": r.get("homepage") or "",
                    "topics": r.get("topics") or [],
                }
            )

        # Sort by stars desc, then keep top 8
        repos.sort(key=lambda x: x["stars"], reverse=True)
        top_repos = repos[:8]

        top_languages = [
            lang for lang, _ in sorted(language_counts.items(), key=lambda x: x[1], reverse=True)
        ][:6]

        return {
            "username": user.get("login") or clean_user,
            "name": user.get("name") or user.get("login") or clean_user,
            "bio": user.get("bio") or "Full-Stack & AI Developer",
            "avatar_url": user.get("avatar_url") or "",
            "location": user.get("location") or "",
            "company": user.get("company") or "",
            "blog": user.get("blog") or "",
            "twitter": user.get("twitter_username") or "",
            "followers": int(user.get("followers", 0)),
            "following": int(user.get("following", 0)),
            "public_repos": int(user.get("public_repos", 0)),
            "total_stars": total_stars,
            "top_languages": top_languages,
            "github_url": user.get("html_url") or f"https://github.com/{clean_user}",
            "repos": top_repos,
        }
    except requests.Timeout:
        return {"error": "GitHub API timed out. Please try again."}
    except Exception as e:
        return {"error": str(e)}