"use client";

import React from "react";
import type { SourceLink } from "@/lib/api";

interface ReportViewProps {
    report: string;
    sources: SourceLink[];
    queryType?: string;
    onFollowUp?: (question: string) => void;
}

const FOLLOW_UP_SUGGESTIONS = [
    "Explain this with a real-world example",
    "Compare alternatives & trade-offs",
    "How do beginners get started?",
];

function renderInline(
    text: string,
    sources: SourceLink[] = []
): React.ReactNode[] {
    // Matches: **bold**, [[1]](url), [label](url), or bare [1]
    const tokenRegex = /(\*\*.*?\*\*|\[\[\d+\]\]\([^)]+\)|\[[^\]]+\]\([^)]+\))/g;
    const parts = text.split(tokenRegex);

    return parts.map((part, idx) => {
        if (!part) return null;

        // Bold text: **text**
        if (part.startsWith("**") && part.endsWith("**")) {
            return (
                <strong key={idx} className="font-semibold text-white">
                    {renderInline(part.slice(2, -2), sources)}
                </strong>
            );
        }

        // Nested citation link: [[1]](url)
        const nestedMatch = part.match(/^\[\[(\d+)\]\]\(([^)]+)\)$/);
        if (nestedMatch) {
            const num = parseInt(nestedMatch[1], 10);
            const rawUrl = nestedMatch[2].trim();
            const fallbackUrl = sources[num - 1]?.url;
            const href = rawUrl.startsWith("http")
                ? rawUrl
                : fallbackUrl && fallbackUrl.startsWith("http")
                    ? fallbackUrl
                    : null;

            if (href) {
                return (
                    <a
                        key={idx}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mx-0.5 inline-flex items-center rounded bg-cyan-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/30 hover:text-cyan-200 transition align-baseline"
                        title={sources[num - 1]?.title || href}
                    >
                        [{num}]
                    </a>
                );
            }
            return (
                <span
                    key={idx}
                    className="mx-0.5 inline-flex items-center rounded bg-zinc-800 px-1.5 py-0.5 text-[11px] font-medium text-zinc-400"
                >
                    [{num}]
                </span>
            );
        }

        // Standard markdown link: [label](url)
        const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        if (linkMatch) {
            const label = linkMatch[1].trim();
            const rawUrl = linkMatch[2].trim();
            const isCitation = /^\d+$/.test(label);
            const num = isCitation ? parseInt(label, 10) : -1;
            const fallbackUrl = isCitation ? sources[num - 1]?.url : undefined;
            const href = rawUrl.startsWith("http")
                ? rawUrl
                : fallbackUrl && fallbackUrl.startsWith("http")
                    ? fallbackUrl
                    : null;

            if (href) {
                return (
                    <a
                        key={idx}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={
                            isCitation
                                ? "mx-0.5 inline-flex items-center rounded bg-cyan-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/30 hover:text-cyan-200 transition align-baseline"
                                : "text-cyan-300 underline decoration-cyan-500/40 underline-offset-2 hover:text-cyan-200 transition"
                        }
                        title={isCitation ? sources[num - 1]?.title || href : href}
                    >
                        {isCitation ? `[${label}]` : label}
                    </a>
                );
            }
            return (
                <span key={idx} className="text-zinc-400">
                    {isCitation ? `[${label}]` : label}
                </span>
            );
        }

        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

function getDomain(src: SourceLink): string {
    if (src.domain) return src.domain;
    try {
        return new URL(src.url).hostname.replace(/^www\./, "");
    } catch {
        return src.url;
    }
}

export default function ReportView({
    report,
    sources,
    onFollowUp,
}: ReportViewProps) {
    const lines = (report || "").split("\n");

    return (
        <div className="rounded-2xl border border-zinc-800/90 bg-zinc-950/90 p-5 sm:p-7 shadow-xl backdrop-blur-md">
            {/* Report Content */}
            <div className="space-y-3 text-sm sm:text-base leading-relaxed text-zinc-200 break-words">
                {lines.map((rawLine, idx) => {
                    const line = rawLine.trim();
                    if (!line) return <div key={idx} className="h-1" />;

                    if (line.startsWith("### ")) {
                        return (
                            <h3
                                key={idx}
                                className="pt-3 text-base sm:text-lg font-semibold text-cyan-300"
                            >
                                {renderInline(line.slice(4), sources)}
                            </h3>
                        );
                    }

                    if (line.startsWith("## ")) {
                        return (
                            <h2
                                key={idx}
                                className="pt-4 text-lg sm:text-xl font-bold text-white border-b border-zinc-800/80 pb-1.5"
                            >
                                {renderInline(line.slice(3), sources)}
                            </h2>
                        );
                    }

                    if (line.startsWith("# ")) {
                        return (
                            <h1
                                key={idx}
                                className="pt-2 text-xl sm:text-2xl font-bold text-white"
                            >
                                {renderInline(line.slice(2), sources)}
                            </h1>
                        );
                    }

                    if (line.startsWith("- ") || line.startsWith("* ")) {
                        return (
                            <div key={idx} className="flex items-start gap-2.5 pl-1">
                                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />
                                <p className="flex-1 text-zinc-200">
                                    {renderInline(line.slice(2), sources)}
                                </p>
                            </div>
                        );
                    }

                    return (
                        <p key={idx} className="text-zinc-300">
                            {renderInline(line, sources)}
                        </p>
                    );
                })}
            </div>

            {/* Verified Sources & Video */}
            {sources && sources.length > 0 && (
                <div className="mt-7 border-t border-zinc-800/80 pt-5">
                    <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                        Verified Sources &amp; Video
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        {sources.map((src, idx) => {
                            const isVideo =
                                src.source_type === "youtube" ||
                                src.source_type === "video" ||
                                src.url.includes("youtube.com") ||
                                src.url.includes("youtu.be");

                            return (
                                <a
                                    key={`${src.url}-${idx}`}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="group flex flex-col justify-between rounded-xl border border-zinc-800 bg-zinc-900/70 p-3.5 hover:border-cyan-500/50 hover:bg-zinc-900 transition"
                                >
                                    <div className="mb-2 flex items-center justify-between gap-2">
                                        <span
                                            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${isVideo
                                                    ? "bg-red-500/15 text-red-300 border border-red-500/30"
                                                    : "bg-cyan-500/15 text-cyan-300 border border-cyan-500/30"
                                                }`}
                                        >
                                            {isVideo
                                                ? "YouTube Video"
                                                : src.source_type || "Web Source"}
                                        </span>
                                        <span className="text-xs text-zinc-500 group-hover:text-cyan-300 transition">
                                            ↗
                                        </span>
                                    </div>
                                    <p className="line-clamp-2 text-sm font-medium text-white">
                                        {src.title || getDomain(src)}
                                    </p>
                                    <p className="mt-1.5 truncate text-xs text-zinc-500">
                                        {getDomain(src)}
                                    </p>
                                </a>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Quick Follow-Up Suggestion Chips */}
            {onFollowUp && (
                <div className="mt-6 flex flex-wrap items-center gap-2 border-t border-zinc-800/80 pt-4">
                    {FOLLOW_UP_SUGGESTIONS.map((suggestion) => (
                        <button
                            key={suggestion}
                            type="button"
                            onClick={() => onFollowUp(suggestion)}
                            className="rounded-full border border-zinc-700 bg-zinc-900/80 px-3.5 py-1.5 text-xs text-zinc-300 hover:border-cyan-500/60 hover:text-white transition"
                        >
                            {suggestion}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}