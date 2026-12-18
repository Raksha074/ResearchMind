"use client";

const AGENTS = [
    { num: "01", name: "Planner", desc: "Breaks topic into 3 latest search angles" },
    { num: "02", name: "Researcher", desc: "Parallel Web, Wiki & ArXiv search" },
    { num: "03", name: "Reader", desc: "Scrapes top 3 URLs concurrently" },
    { num: "04", name: "Writer", desc: "Crisp report + visuals + PPTX" },
    { num: "05", name: "Critic + Revisor", desc: "Auto-improves if score < 8/10" },
];

export default function AgentStatus({ loading, done }: { loading: boolean; done: boolean }) {
    return (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {AGENTS.map((a) => (
                <div key={a.num} className="bento-card rounded-2xl p-4">
                    <div className="flex items-center justify-between">
                        <span className="font-[family-name:var(--font-outfit)] text-xs font-semibold text-zinc-500">
                            {a.num}
                        </span>
                        <span
                            className={`h-2 w-2 rounded-full ${done ? "bg-white" : loading ? "bg-zinc-400 animate-pulse" : "bg-white/20"
                                }`}
                        />
                    </div>
                    <h3 className="mt-3 font-[family-name:var(--font-outfit)] text-sm font-semibold text-white">
                        {a.name}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">{a.desc}</p>
                </div>
            ))}
        </div>
    );
}