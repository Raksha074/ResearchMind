"use client";

import React, { useEffect, useRef, useState } from "react";
import ReportView from "@/components/ReportView";
import { runResearchStream, type ResearchResult } from "@/lib/api";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

type ResearchMode = "simple" | "report" | "deep" | "tech";

type HistoryItem = {
    id: string;
    title: string;
    mode: string;
};

type ChatMessage = {
    id: string;
    role: "user" | "assistant";
    queryText?: string;
    report?: string;
    sources?: ResearchResult["sources"];
    queryType?: string;
};

const MODE_OPTIONS: { id: ResearchMode; label: string }[] = [
    { id: "simple", label: "Quick Brief" },
    { id: "report", label: "Report Writer" },
    { id: "deep", label: "Deep Search" },
    { id: "tech", label: "Tech Reviewer" },
];

export default function HomePage() {
    const [sidebarOpen, setSidebarOpen] = useState(true);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const [sessionId, setSessionId] = useState<string | null>(null);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [query, setQuery] = useState("");
    const [mode, setMode] = useState<ResearchMode>("simple");
    const [loading, setLoading] = useState(false);
    const [statusMsg, setStatusMsg] = useState("");
    const [error, setError] = useState("");
    const [history, setHistory] = useState<HistoryItem[]>([]);

    // File Upload (+)
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [attachedFileName, setAttachedFileName] = useState<string>("");
    const [attachedText, setAttachedText] = useState<string>("");

    // Mic & Audio
    const [listening, setListening] = useState(false);
    const [speaking, setSpeaking] = useState(false);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognitionRef = useRef<any>(null);

    const bottomRef = useRef<HTMLDivElement | null>(null);

    async function loadHistoryFromDB() {
        try {
            const res = await fetch(`${API_BASE}/api/history`);
            if (!res.ok) return;
            const data = await res.json();
            const list = Array.isArray(data) ? data : data.history || [];
            setHistory(
                list
                    .map((item: { id?: string; title?: string; query?: string; mode?: string }) => ({
                        id: item.id || String(Math.random()),
                        title: item.title || item.query || "Untitled",
                        mode: item.mode || "simple",
                    }))
                    .filter((i: HistoryItem) => i.title)
            );
        } catch {
            // Backend offline
        }
    }

    useEffect(() => {
        loadHistoryFromDB();
    }, []);

    useEffect(() => {
        if (messages.length > 0 || loading) {
            bottomRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, loading]);

    function startNewChat() {
        stopAudio();
        setSessionId(null);
        setMessages([]);
        setQuery("");
        setError("");
        clearAttachedFile();
        setMobileMenuOpen(false);
    }

    async function openHistorySession(id: string) {
        stopAudio();
        setError("");
        setMobileMenuOpen(false);
        try {
            const res = await fetch(`${API_BASE}/api/history/${id}`);
            if (!res.ok) return;
            const data = await res.json();
            setSessionId(id);
            const loaded: ChatMessage[] = (data.messages || []).map(
                (m: {
                    id: number;
                    role: "user" | "assistant";
                    query_text?: string;
                    report?: string;
                    sources?: ResearchResult["sources"];
                    query_type?: string;
                }) => ({
                    id: `${m.id}-${m.role}`,
                    role: m.role,
                    queryText: m.query_text,
                    report: m.report,
                    sources: m.sources,
                    queryType: m.query_type,
                })
            );
            setMessages(loaded);
        } catch {
            setError("Could not load that chat from history.");
        }
    }

    async function deleteHistoryItem(e: React.MouseEvent, id: string) {
        e.stopPropagation();
        try {
            await fetch(`${API_BASE}/api/history/${id}`, { method: "DELETE" });
            setHistory((prev) => prev.filter((item) => item.id !== id));
            if (sessionId === id) {
                startNewChat();
            }
        } catch {
            setError("Failed to delete chat.");
        }
    }

    async function clearAllHistory() {
        try {
            await fetch(`${API_BASE}/api/history`, { method: "DELETE" });
            setHistory([]);
            startNewChat();
        } catch {
            setError("Failed to clear history.");
        }
    }

    async function handleResearch(
        targetQuery?: string,
        targetMode?: ResearchMode
    ) {
        const baseQ = (targetQuery ?? query).trim();
        const activeMode = targetMode ?? mode;
        if (!baseQ && !attachedText) return;

        const currentSession =
            sessionId ||
            (typeof crypto !== "undefined" && crypto.randomUUID
                ? crypto.randomUUID()
                : `sess-${Date.now()}`);
        if (!sessionId) setSessionId(currentSession);

        const displayText = baseQ || `Summarize ${attachedFileName}`;
        const finalQuery = attachedText
            ? `${displayText}\n\n[Attached File: ${attachedFileName}]\n${attachedText.slice(0, 4000)}`
            : displayText;

        setMessages((prev) => [
            ...prev,
            { id: `u-${Date.now()}`, role: "user", queryText: displayText },
        ]);
        setQuery("");
        clearAttachedFile();
        stopAudio();
        setLoading(true);
        setError("");
        setStatusMsg(
            `Starting ${MODE_OPTIONS.find((m) => m.id === activeMode)?.label || activeMode}...`
        );

        try {
            const data = await runResearchStream(
                finalQuery,
                (msg) => setStatusMsg(msg),
                activeMode,
                currentSession
            );
            setMessages((prev) => [
                ...prev,
                {
                    id: `a-${Date.now()}`,
                    role: "assistant",
                    queryText: displayText,
                    report: data.report,
                    sources: data.sources,
                    queryType: data.query_type,
                },
            ]);
            loadHistoryFromDB();
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : "Something went wrong while researching."
            );
        } finally {
            setLoading(false);
            setStatusMsg("");
        }
    }

    function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        handleResearch(query, mode);
    }

    function handleFollowUp(followUpQuestion: string) {
        handleResearch(followUpQuestion, mode);
    }

    async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        setAttachedFileName(file.name);
        try {
            const text = await file.text();
            setAttachedText(text);
        } catch {
            setError("Could not read that file. Try a .txt, .md, .csv, or .json file.");
        }
    }

    function clearAttachedFile() {
        setAttachedFileName("");
        setAttachedText("");
        if (fileInputRef.current) fileInputRef.current.value = "";
    }

    function toggleMic() {
        if (typeof window === "undefined") return;

        if (listening && recognitionRef.current) {
            recognitionRef.current.stop();
            setListening(false);
            return;
        }

        const SpeechRecognition =
            (window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>).webkitSpeechRecognition;

        if (!SpeechRecognition) {
            setError("Voice input is not supported in this browser. Try Chrome or Edge.");
            return;
        }

        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const recognition = new (SpeechRecognition as any)();
            recognition.lang = "en-IN";
            recognition.continuous = false;
            recognition.interimResults = true;
            recognitionRef.current = recognition;

            const baseText = query.trim();

            recognition.onstart = () => setListening(true);
            recognition.onresult = (event: {
                results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
            }) => {
                let transcript = "";
                for (let i = 0; i < event.results.length; i++) {
                    transcript += event.results[i][0].transcript;
                }
                if (transcript.trim()) {
                    setQuery(baseText ? `${baseText} ${transcript.trim()}` : transcript.trim());
                }
            };
            recognition.onerror = () => setListening(false);
            recognition.onend = () => {
                setListening(false);
                recognitionRef.current = null;
            };
            recognition.start();
        } catch {
            setError("Could not start microphone. Check browser mic permissions.");
            setListening(false);
        }
    }

    function toggleAudioForReport(reportText: string) {
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
            setError("Audio playback is not supported in this browser.");
            return;
        }
        if (speaking) {
            stopAudio();
            return;
        }
        const cleanSpeech = reportText
            .replace(/[#*`>_]/g, " ")
            .replace(/\s+/g, " ")
            .trim();
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(cleanSpeech);
        utterance.rate = 1.0;
        utterance.onend = () => setSpeaking(false);
        utterance.onerror = () => setSpeaking(false);
        setSpeaking(true);
        window.speechSynthesis.speak(utterance);
    }

    function stopAudio() {
        if (typeof window !== "undefined" && "speechSynthesis" in window) {
            window.speechSynthesis.cancel();
        }
        setSpeaking(false);
    }

    function exportAsSlides(titleText: string, reportText: string) {
        const title = (titleText || "Research Brief").replace(/[<>]/g, "");
        const sections = reportText
            .split(/\n(?=##\s|###\s)/g)
            .map((s) => s.trim())
            .filter(Boolean);

        const slidesHtml = sections
            .map((sec, idx) => {
                const lines = sec.split("\n");
                const heading = lines[0].replace(/^#+\s*/, "").replace(/[<>]/g, "");
                const body = lines
                    .slice(1)
                    .map((l) => l.trim())
                    .filter(Boolean)
                    .map((l) =>
                        l.startsWith("- ") || l.startsWith("* ")
                            ? `<li>${l.slice(2).replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")}</li>`
                            : `<p>${l.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")}</p>`
                    )
                    .join("");
                return `
          <section class="slide">
            <div class="meta">ResearchMind • Slide ${idx + 1}</div>
            <h2>${heading}</h2>
            <div class="content">${body.includes("<li>") ? `<ul>${body}</ul>` : body}</div>
          </section>`;
            })
            .join("");

        const doc = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${title} — Slides</title>
  <style>
    body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: #09090b; color: #f4f4f5; }
    .slide { min-height: 92vh; padding: 64px 72px; border-bottom: 1px solid #27272a; box-sizing: border-box; page-break-after: always; display: flex; flex-direction: column; justify-content: center; }
    .meta { color: #22d3ee; font-size: 13px; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 18px; }
    h2 { font-size: 40px; margin: 0 0 28px; color: #ffffff; }
    .content { font-size: 20px; line-height: 1.65; color: #d4d4d8; max-width: 960px; }
    ul { padding-left: 24px; }
    li { margin-bottom: 14px; }
    strong { color: #ffffff; }
  </style>
</head>
<body>${slidesHtml}</body>
</html>`;

        const blob = new Blob([doc], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-slides.html`;
        a.click();
        URL.revokeObjectURL(url);
    }

    const isEmptyState = messages.length === 0 && !loading && !error;

    return (
        <div className="relative flex min-h-screen bg-black text-white">
            {/* Subtle Star Background */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 z-0 opacity-40"
                style={{
                    backgroundImage:
                        "radial-gradient(rgba(255,255,255,0.18) 1px, transparent 1px), radial-gradient(rgba(34,211,238,0.12) 1px, transparent 1px)",
                    backgroundSize: "48px 48px, 96px 96px",
                    backgroundPosition: "0 0, 24px 24px",
                }}
            />

            {/* Two Floating Corner Stars (hidden on very small phones to reduce clutter) */}
            <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="pointer-events-none fixed top-12 right-12 z-0 hidden sm:block h-28 w-28 text-zinc-700/40 animate-pulse"
            >
                <path
                    d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z"
                    stroke="currentColor"
                    strokeWidth="1"
                />
            </svg>
            <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                className="pointer-events-none fixed bottom-16 right-28 z-0 hidden sm:block h-16 w-16 text-cyan-400/20 animate-bounce"
                style={{ animationDuration: "4s" }}
            >
                <path
                    d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z"
                    stroke="currentColor"
                    strokeWidth="1.2"
                />
            </svg>

            {/* Ambient Glows */}
            <div
                aria-hidden="true"
                className="pointer-events-none fixed -top-24 right-10 z-0 h-72 w-72 rounded-full bg-cyan-500/10 blur-3xl"
            />
            <div
                aria-hidden="true"
                className="pointer-events-none fixed bottom-10 left-10 z-0 h-64 w-64 rounded-full bg-purple-500/10 blur-3xl"
            />

            {/* Mobile Drawer Backdrop */}
            {mobileMenuOpen && (
                <div
                    className="fixed inset-0 z-30 bg-black/70 backdrop-blur-sm md:hidden"
                    onClick={() => setMobileMenuOpen(false)}
                />
            )}

            {/* Sidebar: Slide-over drawer on mobile, sticky on md+ */}
            <aside
                className={`fixed inset-y-0 left-0 z-40 flex h-screen shrink-0 flex-col border-r border-zinc-800/80 bg-zinc-950/95 backdrop-blur-xl transition-transform duration-200 md:sticky md:top-0 md:z-20 md:translate-x-0 md:bg-zinc-950/85 ${mobileMenuOpen ? "translate-x-0 w-72 p-4" : "-translate-x-full w-72 p-4"
                    } ${sidebarOpen ? "md:w-64 md:p-4" : "md:w-16 md:p-2"}`}
            >
                <div className="mb-5 flex items-center justify-between gap-2">
                    {(sidebarOpen || mobileMenuOpen) && (
                        <div className="flex items-center gap-2">
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/15 text-sm text-cyan-300">
                                ✦
                            </span>
                            <span className="text-sm font-semibold tracking-tight text-white">
                                Research<span className="text-slate-400">Mind</span>
                            </span>
                        </div>
                    )}
                    {/* Desktop collapse toggle */}
                    <button
                        type="button"
                        onClick={() => setSidebarOpen((v) => !v)}
                        className="hidden md:inline-flex rounded-lg border border-zinc-800 bg-zinc-900 px-2 py-1 text-xs text-zinc-400 hover:border-zinc-600 hover:text-white transition"
                        title="Toggle sidebar"
                    >
                        {sidebarOpen ? "←" : "→"}
                    </button>
                    {/* Mobile close button */}
                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(false)}
                        className="inline-flex md:hidden rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 py-1 text-xs text-zinc-300 hover:text-white"
                        title="Close menu"
                    >
                        ✕
                    </button>
                </div>

                {/* + New Chat Button */}
                <button
                    type="button"
                    onClick={startNewChat}
                    className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-sm font-medium text-cyan-200 hover:bg-cyan-500/20 transition"
                >
                    <span>+</span>
                    {(sidebarOpen || mobileMenuOpen) && <span>New Chat</span>}
                </button>

                {/* Active Workspace Label */}
                <div className="flex w-full items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-sm font-medium text-black">
                    <span>✦</span>
                    {(sidebarOpen || mobileMenuOpen) && <span>Deep Research</span>}
                </div>

                {/* Recent History */}
                {(sidebarOpen || mobileMenuOpen) && (
                    <div className="mt-6 flex min-h-0 flex-1 flex-col border-t border-zinc-800/80 pt-4">
                        <div className="mb-2 flex shrink-0 items-center justify-between px-1">
                            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                                Recent Chats
                            </p>
                            {history.length > 0 && (
                                <button
                                    type="button"
                                    onClick={clearAllHistory}
                                    className="text-[11px] text-zinc-500 hover:text-red-400 transition"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                        <div className="flex-1 space-y-1 overflow-y-auto pr-1">
                            {history.map((item) => {
                                const isActive = item.id === sessionId;
                                return (
                                    <div
                                        key={item.id}
                                        onClick={() => openHistorySession(item.id)}
                                        className={`group flex cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 md:py-1.5 text-xs transition ${isActive
                                                ? "bg-zinc-800 text-white"
                                                : "text-zinc-400 hover:bg-zinc-900 hover:text-white"
                                            }`}
                                    >
                                        <span className="truncate">{item.title}</span>
                                        <button
                                            type="button"
                                            onClick={(e) => deleteHistoryItem(e, item.id)}
                                            title="Delete chat"
                                            className="shrink-0 rounded px-1 text-zinc-500 opacity-100 md:opacity-0 hover:bg-red-500/20 hover:text-red-400 md:group-hover:opacity-100 transition"
                                        >
                                            ×
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}
            </aside>

            {/* Main Content */}
            <main className="relative z-10 flex min-h-screen flex-1 flex-col w-full">
                {/* Mobile Top Bar */}
                <header className="sticky top-0 z-20 flex items-center justify-between border-b border-zinc-800/80 bg-zinc-950/90 px-4 py-3 backdrop-blur-md md:hidden">
                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen(true)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-800 bg-zinc-900 text-zinc-200"
                        aria-label="Open menu"
                    >
                        ☰
                    </button>
                    <div className="flex items-center gap-1.5">
                        <span className="text-cyan-300 text-sm">✦</span>
                        <span className="text-sm font-semibold tracking-tight text-white">
                            Research<span className="text-slate-400">Mind</span>
                        </span>
                    </div>
                    <button
                        type="button"
                        onClick={startNewChat}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 text-xs font-medium text-cyan-200"
                    >
                        + New
                    </button>
                </header>

                <div
                    className={`mx-auto flex w-full max-w-4xl flex-1 flex-col px-3 sm:px-6 md:px-8 py-4 sm:py-6 ${isEmptyState ? "justify-center pb-12 sm:pb-16" : "justify-between"
                        }`}
                >
                    {/* Header (centered in empty state) */}
                    {isEmptyState && (
                        <div className="mb-6 text-center px-2">
                            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white">
                                ✦ Research<span className="text-slate-400">Mind</span>
                            </h1>
                            <p className="mt-2 text-xs sm:text-sm text-zinc-400">
                                Multi-agent AI research for tech &amp; business — verified sources, reports &amp; slides
                            </p>
                        </div>
                    )}

                    {/* Chat Thread Messages */}
                    {!isEmptyState && (
                        <div className="mb-6 flex-1 space-y-6">
                            {messages.map((msg) =>
                                msg.role === "user" ? (
                                    <div key={msg.id} className="flex justify-end">
                                        <div className="max-w-[85%] sm:max-w-2xl rounded-2xl border border-zinc-700 bg-zinc-900 px-4 py-3 text-sm sm:text-base text-white break-words">
                                            {msg.queryText}
                                        </div>
                                    </div>
                                ) : (
                                    <div key={msg.id} className="space-y-2">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <span className="rounded-md border border-zinc-800 bg-zinc-900/80 px-2.5 py-0.5 text-[11px] font-medium text-cyan-300">
                                                {MODE_OPTIONS.find((m) => m.id === msg.queryType)?.label || "Quick Brief"}
                                            </span>
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => toggleAudioForReport(msg.report || "")}
                                                    className="rounded-lg border border-zinc-800 bg-zinc-950/80 px-3 py-1 text-xs font-medium text-zinc-300 hover:border-zinc-600 hover:text-white transition"
                                                >
                                                    {speaking ? "Stop" : "Listen"}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        exportAsSlides(msg.queryText || "Research", msg.report || "")
                                                    }
                                                    className={`rounded-lg border px-3 py-1 text-xs font-medium transition ${msg.queryType === "report"
                                                            ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
                                                            : "border-zinc-800 bg-zinc-950/80 text-zinc-300 hover:border-cyan-500/60 hover:text-white"
                                                        }`}
                                                >
                                                    Create PPT
                                                </button>
                                            </div>
                                        </div>
                                        <ReportView
                                            report={msg.report || ""}
                                            sources={msg.sources || []}
                                            queryType={msg.queryType || "simple"}
                                            onFollowUp={handleFollowUp}
                                        />
                                    </div>
                                )
                            )}

                            {loading && (
                                <div className="rounded-xl border border-zinc-800 bg-zinc-950/90 px-4 py-3 text-sm text-cyan-300">
                                    {statusMsg || "Researching..."}
                                </div>
                            )}

                            {error && (
                                <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                                    {error}
                                </div>
                            )}
                            <div ref={bottomRef} />
                        </div>
                    )}

                    {/* Input Area (2-row responsive on mobile, 1-row on sm+) */}
                    <div
                        className={
                            isEmptyState
                                ? ""
                                : "sticky bottom-0 bg-black/85 pb-2 pt-3 backdrop-blur-md"
                        }
                    >
                        {attachedFileName && (
                            <div className="mb-2 inline-flex w-fit items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs text-cyan-300">
                                <span className="truncate max-w-[200px]">📎 {attachedFileName}</span>
                                <button
                                    type="button"
                                    onClick={clearAttachedFile}
                                    className="text-zinc-300 hover:text-white"
                                >
                                    ×
                                </button>
                            </div>
                        )}

                        <form
                            onSubmit={handleSubmit}
                            className="flex flex-col gap-2 rounded-2xl border border-zinc-800 bg-zinc-950/95 p-2 shadow-2xl backdrop-blur-md sm:flex-row sm:items-center"
                        >
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".txt,.md,.csv,.json,.pdf"
                                onChange={handleFileChange}
                                className="hidden"
                            />

                            {/* Text Input */}
                            <input
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder={
                                    isEmptyState
                                        ? "Ask anything — FastAPI vs Django, RAG..."
                                        : "Ask a follow-up in this chat..."
                                }
                                className="w-full sm:flex-1 sm:order-3 bg-transparent px-2.5 py-2 text-sm sm:text-base text-white placeholder-zinc-500 focus:outline-none"
                            />

                            {/* Controls Row */}
                            <div className="flex items-center justify-between gap-2 sm:contents">
                                <div className="flex items-center gap-2 sm:contents">
                                    <button
                                        type="button"
                                        onClick={() => fileInputRef.current?.click()}
                                        title="Upload file"
                                        className="flex h-9 w-9 sm:h-10 sm:w-10 sm:order-1 shrink-0 items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900 text-lg text-zinc-300 hover:border-zinc-600 hover:text-white transition"
                                    >
                                        +
                                    </button>

                                    <select
                                        value={mode}
                                        onChange={(e) => setMode(e.target.value as ResearchMode)}
                                        title="Choose AI Agent"
                                        className="h-9 sm:h-10 sm:order-2 shrink-0 rounded-xl border border-zinc-800 bg-zinc-900 px-2.5 sm:px-3 text-xs sm:text-sm font-medium text-zinc-200 hover:border-zinc-600 focus:border-cyan-500 focus:outline-none cursor-pointer"
                                    >
                                        {MODE_OPTIONS.map((opt) => (
                                            <option
                                                key={opt.id}
                                                value={opt.id}
                                                className="bg-zinc-950 text-white"
                                            >
                                                {opt.label}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="flex items-center gap-2 sm:contents">
                                    <button
                                        type="button"
                                        onClick={toggleMic}
                                        title={listening ? "Stop listening" : "Voice input"}
                                        className={`flex h-9 w-9 sm:h-10 sm:w-10 sm:order-4 shrink-0 items-center justify-center rounded-xl border transition ${listening
                                                ? "border-red-500/70 bg-red-500/20 text-red-400 animate-pulse"
                                                : "border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-600 hover:text-white"
                                            }`}
                                    >
                                        {listening ? (
                                            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
                                                <rect x="6" y="6" width="12" height="12" rx="2" />
                                            </svg>
                                        ) : (
                                            <svg
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2"
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                className="h-4 w-4"
                                            >
                                                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                                                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                                                <line x1="12" x2="12" y1="19" y2="22" />
                                            </svg>
                                        )}
                                    </button>

                                    <button
                                        type="submit"
                                        disabled={loading || (!query.trim() && !attachedText)}
                                        className="sm:order-5 rounded-xl bg-white px-4 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-black hover:bg-zinc-200 disabled:opacity-50 transition whitespace-nowrap"
                                    >
                                        {loading ? "Thinking..." : isEmptyState ? "Generate →" : "Send →"}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            </main>
        </div>
    );
}