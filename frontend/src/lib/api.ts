import type {
  DashboardMetrics,
  ModerateResponse,
  ModerationLogDetail,
  ModerationLogSummary,
  RagDocRecord,
  SseRagEvent,
  SseStageEvent,
  StackHealthResponse,
  Tier1Response,
} from "./types";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8080/api/v1";

export interface StreamHandlers {
  onStage?: (ev: SseStageEvent) => void;
  onTier1?: (ev: Tier1Response) => void;
  onRag?: (ev: SseRagEvent) => void;
  onCacheHit?: (ev: ModerateResponse) => void;
  onFinal?: (ev: ModerateResponse) => void;
  onError?: (msg: string) => void;
}

export async function streamModeration(
  payload: { text: string; postId?: string; bypassCache?: boolean },
  handlers: StreamHandlers,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch(`${API_BASE}/moderate/stream`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "text/event-stream",
    },
    body: JSON.stringify(payload),
    signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Stream request failed (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";

  const processBlock = (block: string) => {
    const lines = block.split("\n");
    let eventName = "message";
    const dataLines: string[] = [];

    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const rawJson = dataLines.join("\n");
    try {
      const parsed = JSON.parse(rawJson);
      switch (eventName) {
        case "stage":
          handlers.onStage?.(parsed as SseStageEvent);
          break;
        case "tier1_complete":
          handlers.onTier1?.(parsed as Tier1Response);
          break;
        case "rag_retrieved":
          handlers.onRag?.(parsed as SseRagEvent);
          break;
        case "cache_hit":
          handlers.onCacheHit?.(parsed as ModerateResponse);
          break;
        case "final_verdict":
          handlers.onFinal?.(parsed as ModerateResponse);
          break;
        case "error":
          handlers.onError?.(parsed?.message || "Unknown stream error");
          break;
      }
    } catch {
      // Ignore incomplete keep-alive chunks
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");

    let sepIndex = buffer.indexOf("\n\n");
    while (sepIndex !== -1) {
      const block = buffer.slice(0, sepIndex).trim();
      buffer = buffer.slice(sepIndex + 2);
      if (block) processBlock(block);
      sepIndex = buffer.indexOf("\n\n");
    }
  }

  if (buffer.trim()) {
    processBlock(buffer.trim());
  }
}

export async function fetchStackHealth(): Promise<StackHealthResponse> {
  const res = await fetch(`${API_BASE}/health/stack`, { cache: "no-store" });
  if (!res.ok) throw new Error("Health check failed");
  return res.json();
}

export async function fetchMetrics(): Promise<DashboardMetrics> {
  const res = await fetch(`${API_BASE}/metrics`, { cache: "no-store" });
  if (!res.ok) throw new Error("Metrics fetch failed");
  return res.json();
}

export async function fetchLogs(
  filter = "all",
  limit = 20
): Promise<ModerationLogSummary[]> {
  const res = await fetch(
    `${API_BASE}/logs?filter=${encodeURIComponent(filter)}&limit=${limit}`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error("Logs fetch failed");
  return res.json();
}

export async function fetchLogDetail(id: string): Promise<ModerationLogDetail> {
  const res = await fetch(`${API_BASE}/logs/${id}`, { cache: "no-store" });
  if (!res.ok) throw new Error("Log detail fetch failed");
  return res.json();
}

export async function fetchRagDocs(): Promise<RagDocRecord[]> {
  const res = await fetch(`${API_BASE}/rag/docs`, { cache: "no-store" });
  if (!res.ok) throw new Error("RAG docs fetch failed");
  return res.json();
}