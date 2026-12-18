"use client";

import { useState } from "react";

interface HeroProps {
    topic: string;
    setTopic: (v: string) => void;
    mode: string;
    setMode: (v: string) => void;
    loading: boolean;
    onRun: () => void;
}

const MODES = ["Quick Brief", "Deep Dive", "Academic"];
const EXAMPLES = ["AI Agents 2026", "Solid-state batteries 2026", "CRISPR gene therapy"];

export default function Hero({ topic, setTopic, mode, setMode, loading, onRun }: HeroProps) {
    const [listening, setListening] = useState(false);

    const handleVoice = () => {
        const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (!SpeechRec) {
            alert("Voice input works in Chrome / Edge browsers.");
            return;
        }
        const rec = new SpeechRec();
        rec.lang = "en-IN";
        rec.interimResults = false;
        setListening(true);
        rec.onresult = (e: any) => {
            const spoken = e.results[0][0].transcript;
            setTopic(spoken);
            setListening(false);
        };
        rec.onerror = () => setListening(false);
        rec.onend = () => setListening(false);
        rec.start();
    };

    return (
        <section className="relative pt-14 pb-10">
            {/* Subtle monochrome sparkles */}
            <svg
                className="sparkle-float pointer-events-none absolute -top-2 right-4 hidden h-28 w-28 text-white/20 md:block"
                viewBox="0 0 100 100"
                fill="none"
            >
                <path
                    d="M50 5C53 34 66 47 95 50C66 53 53 66 50 95C47 66 34 53 5 50C34 47 47 34 50 5Z"
                    stroke="currentColor"
                    strokeWidth="1.2"
                />
            </svg>
            <svg
                className="sparkle-float-delay pointer-events-none absolute top-24 right-32 hidden h-12 w-12 text-white/30 md:block"
                viewBox="0 0 100 100"
                fill="currentColor"
            >
                <path d="M50 8C53 36 64 47 92 50C64 53 53 64 50 92C47 64 36 53 8 50C36 47 47 36 50 8Z" />
            </svg>

            {/* Badge */}
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1 text-xs font-medium text-zinc-300">
                <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                5-Agent Autonomous Research
            </div>

            {/* Heading */}
            <h1 className="font-[family-name:var(--font-outfit)] text-4xl font-bold tracking-tight text-white sm:text-6xl">
                Research smarter,
                <br />
                <span className="text-zinc-400">in seconds.</span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
                Speak or type any topic. Five AI agents search live 2026 sources, verify facts,
                generate visuals, and prepare your audio briefing and slides.
            </p>

            {/* Search Bar */}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                    <input
                        type="text"
                        value={topic}
                        onChange={(e) => setTopic(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && !loading && onRun()}
                        placeholder="e.g. Solid-state batteries 2026..."
                        className="w-full rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3.5 pr-12 text-sm text-white placeholder-zinc-500 outline-none transition focus:border-white/40"
                    />
                    <button
                        type="button"
                        onClick={handleVoice}
                        title="Speak topic"
                        className={`absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-2 text-xs transition ${listening ? "bg-white text-black" : "text-zinc-400 hover:bg-white/10 hover:text-white"
                            }`}
                    >
                        {listening ? "●" : "🎙"}
                    </button>
                </div>

                <button
                    onClick={onRun}
                    disabled={loading || !topic.trim()}
                    className="rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {loading ? "Researching..." : "Run Research →"}
                </button>
            </div>

            {/* Mode Pills + Examples */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-lg border border-white/10 bg-white/[0.02] p-1">
                    {MODES.map((m) => (
                        <button
                            key={m}
                            onClick={() => setMode(m)}
                            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${mode === m ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                                }`}
                        >
                            {m}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap gap-2">
                    {EXAMPLES.map((ex) => (
                        <button
                            key={ex}
                            onClick={() => setTopic(ex)}
                            className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-400 transition hover:border-white/30 hover:text-white"
                        >
                            {ex}
                        </button>
                    ))}
                </div>
            </div>
        </section>
    );
}