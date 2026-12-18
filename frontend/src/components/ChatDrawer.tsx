"use client";

import { useState } from "react";
import { askFollowup, ResearchResult } from "@/lib/api";

export default function ChatDrawer({ data }: { data: ResearchResult }) {
    const [messages, setMessages] = useState<{ role: "user" | "ai"; text: string }[]>([]);
    const [input, setInput] = useState("");
    const [busy, setBusy] = useState(false);

    const send = async () => {
        const q = input.trim();
        if (!q || busy) return;
        setInput("");
        setMessages((m) => [...m, { role: "user", text: q }]);
        setBusy(true);
        try {
            const ans = await askFollowup(data.topic, data.report, data.research, q);
            setMessages((m) => [...m, { role: "ai", text: ans }]);
        } catch {
            setMessages((m) => [...m, { role: "ai", text: "Error getting answer. Check backend." }]);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="bento-card mt-6 rounded-2xl p-5">
            <h3 className="font-[family-name:var(--font-outfit)] text-sm font-semibold text-white">
                Ask a Follow-up
            </h3>

            {messages.length > 0 && (
                <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
                    {messages.map((m, i) => (
                        <div
                            key={i}
                            className={`rounded-xl px-4 py-2.5 text-sm leading-relaxed ${m.role === "user"
                                    ? "ml-auto max-w-[85%] bg-white text-black"
                                    : "mr-auto max-w-[85%] border border-white/10 bg-white/[0.03] text-zinc-200"
                                }`}
                        >
                            {m.text}
                        </div>
                    ))}
                </div>
            )}

            <div className="mt-4 flex gap-2">
                <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && send()}
                    placeholder="Ask anything about this report..."
                    className="flex-1 rounded-xl border border-white/15 bg-white/[0.03] px-4 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-white/35"
                />
                <button
                    onClick={send}
                    disabled={busy || !input.trim()}
                    className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-black transition hover:bg-zinc-200 disabled:opacity-40"
                >
                    {busy ? "..." : "Send"}
                </button>
            </div>
        </div>
    );
}