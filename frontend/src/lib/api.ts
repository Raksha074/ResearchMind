const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export type SourceItem = {
    title?: string;
    url: string;
    snippet?: string;
    domain?: string;
    source_type?: string;
};

export type SourceLink = SourceItem;

export type ResearchResult = {
    report: string;
    sources: SourceItem[];
    query_type: string;
    session_id?: string;
};

type StreamEvent =
    | { type: "status"; message: string }
    | { type: "result"; data: ResearchResult }
    | { type: "error"; message: string };

export async function runResearchStream(
    query: string,
    onStatus?: (message: string) => void,
    mode: "simple" | "report" | "deep" | "tech" = "simple",
    sessionId?: string
): Promise<ResearchResult> {
    const res = await fetch(`${API_BASE}/api/research-stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            query,
            mode,
            session_id: sessionId,
        }),
    });

    if (!res.ok) {
        const errText = await res.text().catch(() => "");
        throw new Error(errText || `Request failed with status ${res.status}`);
    }

    if (!res.body) {
        throw new Error("Streaming is not supported in this browser.");
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finalResult: ResearchResult | null = null;

    while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() || "";

        for (const part of parts) {
            const line = part
                .split("\n")
                .find((l) => l.startsWith("data:"));
            if (!line) continue;

            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;

            const event = JSON.parse(rawJson) as StreamEvent;

            if (event.type === "status") {
                onStatus?.(event.message);
            } else if (event.type === "error") {
                throw new Error(event.message || "Research failed.");
            } else if (event.type === "result") {
                finalResult = event.data;
            }
        }
    }

    if (!finalResult) {
        throw new Error("No research result received from server.");
    }

    return finalResult;
}