export default function Logo() {
    return (
        <div className="flex items-center gap-2.5 select-none">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/20 bg-white/[0.06] shadow-[0_0_20px_rgba(255,255,255,0.08)]">
                <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z" strokeLinejoin="round" />
                </svg>
            </div>
            <span className="font-[family-name:var(--font-outfit)] text-lg font-bold tracking-tight text-white">
                Research<span className="text-zinc-400">Mind</span>
            </span>
        </div>
    );
}