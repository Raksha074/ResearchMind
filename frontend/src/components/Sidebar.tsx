"use client";

import Logo from "./Logo";

export interface HistoryItem {
    id: string;
    type: "research" | "coding";
    title: string;
    timestamp: number;
    data?: any;
    messages?: { role: "user" | "assistant"; text: string }[];
}

export default function Sidebar({
    activeTab,
    setActiveTab,
    history,
    activeId,
    onNewChat,
    onSelectHistory,
    onDeleteHistory,
}: {
    activeTab: "research" | "coding";
    setActiveTab: (tab: "research" | "coding") => void;
    history: HistoryItem[];
    activeId: string | null;
    onNewChat: () => void;
    onSelectHistory: (item: HistoryItem) => void;
    onDeleteHistory: (id: string) => void;
}) {
    return (
        <aside className="flex h-screen w-64 shrink-0 flex-col border-r border-white/10 bg-[#070709]/90 p-4 backdrop-blur-xl">
            <div className="mb-5">
                <Logo />
            </div>

            {/* New Chat */}
            <button
                onClick={onNewChat}
                className="mb-4 flex w-full items-center justify-center gap-2 rounded-xl bg-white px-3 py-2.5 text-xs font-semibold text-black transition hover:bg-zinc-200"
            >
                <span>+ New Chat</span>
            </button>

            {/* Mode Switcher: Research vs Coding */}
            <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
                <button
                    onClick={() => setActiveTab("research")}
                    className={`rounded-lg py-1.5 text-xs font-medium transition ${activeTab === "research" ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                        }`}
                >
                    Research
                </button>
                <button
                    onClick={() => setActiveTab("coding")}
                    className={`rounded-lg py-1.5 text-xs font-medium transition ${activeTab === "coding" ? "bg-white text-black" : "text-zinc-400 hover:text-white"
                        }`}
                >
                    Coding
                </button>
            </div>

            {/* History List */}
            <div className="mb-2 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                History
            </div>
            <div className="flex-1 space-y-1 overflow-y-auto pr-1">
                {history.length === 0 ? (
                    <p className="px-2 py-3 text-xs text-zinc-500">No saved chats yet.</p>
                ) : (
                    history.map((item) => (
                        <div
                            key={item.id}
                            onClick={() => onSelectHistory(item)}
                            className={`group flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs transition ${activeId === item.id
                                    ? "bg-white/10 text-white"
                                    : "text-zinc-400 hover:bg-white/[0.05] hover:text-white"
                                }`}
                        >
                            <div className="flex min-w-0 items-center gap-2">
                                <span className="text-[10px] text-zinc-500">
                                    {item.type === "coding" ? "</>" : "✦"}
                                </span>
                                <span className="truncate">{item.title}</span>
                            </div>
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDeleteHistory(item.id);
                                }}
                                className="ml-2 hidden text-zinc-500 hover:text-red-400 group-hover:inline"
                                title="Delete"
                            >
                                ✕
                            </button>
                        </div>
                    ))
                )}
            </div>

            <div className="mt-3 border-t border-white/10 pt-3 text-[11px] text-zinc-500">
                Live · 2026
            </div>
        </aside>
    );
}