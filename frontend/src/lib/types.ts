export type SystemMood = "idle" | "tier1" | "tier2" | "safe" | "hostile" | "cache";

export type NavTab = "analyzer" | "audit" | "vault" | "benchmarks";

export interface TokenAttribution {
  token: string;
  weight: number;
  start: number;
  end: number;
}

export interface RagCitation {
  id: string;
  title: string;
  category: string;
  sourceName: string;
  similarity: number;
}

export interface Tier1Response {
  post_id: string | null;
  cleaned_text: string;
  script_type: string;
  is_hostile: boolean;
  coarse_score: number;
  uncertainty_entropy: number;
  routing_decision: "RESOLVE_SAFE" | "RESOLVE_HOSTILE" | "ESCALATE_TIER2";
  routing_reason: string;
  active_fine_labels: string[];
  fine_scores: Record<string, number>;
  attributions: TokenAttribution[];
  latency_ms: number;
  model_version: string;
}

export interface SseStageEvent {
  stage: "CACHE_CHECK" | "TIER1_RUNNING" | "TIER2_EMBEDDING" | "TIER2_REASONING";
  label: string;
  elapsedMs: number;
}

export interface SseRagEvent {
  retrievedDocs: RagCitation[];
  embeddingMs: number;
  retrievalMs: number;
  elapsedMs: number;
}

export interface ModerateResponse {
  logId: string;
  postId: string | null;
  cacheHit: boolean;
  cleanedText: string;
  scriptType: string;
  finalIsHostile: boolean;
  finalLabels: string[];
  finalConfidence: number;
  moderatorStatus: string;
  tier1ModelVersion: string;
  tier1CoarseScore: number;
  tier1Entropy: number;
  tier1RoutingDecision: string;
  tier1RoutingReason: string;
  tier1FineScores: Record<string, number>;
  attributions: TokenAttribution[];
  tier1LatencyMs: number;
  escalatedToTier2: boolean;
  tier2Verdict: string | null;
  tier2Rationale: string | null;
  tier2Citations: RagCitation[];
  tier2LatencyMs: number | null;
  totalLatencyMs: number;
}

export interface ModerationLogSummary {
  id: string;
  externalPostId: string | null;
  rawText: string;
  scriptType: string;
  tier1CoarseScore: number;
  tier1RoutingDecision: string;
  escalatedToTier2: boolean;
  tier2Verdict: string | null;
  tier2Rationale: string | null;
  finalIsHostile: boolean;
  finalLabels: string[];
  finalConfidence: number;
  moderatorStatus: string;
  tier1LatencyMs: number;
  tier2LatencyMs: number | null;
  createdAt: string;
}

export interface ModerationLogDetail extends ModerationLogSummary {
  cleanedText: string;
  tier1ModelVersion: string;
  tier1Entropy: number;
  tier1RoutingReason: string;
  tier1FineScores: Record<string, number>;
  attributions: TokenAttribution[];
  tier2Citations: RagCitation[];
}

export interface DashboardMetrics {
  totalModerated: number;
  totalHostile: number;
  totalSafe: number;
  tier1ResolvedCount: number;
  tier2EscalatedCount: number;
  pendingReviewCount: number;
  avgTier1LatencyMs: number;
  avgTier2LatencyMs: number;
  ragDocsTotal: number;
  ragDocsEmbedded: number;
}

export interface StackHealthResponse {
  backend: string;
  postgres: string;
  redis: string;
  mlService: string;
  geminiConfigured: boolean;
  mlModelVersion: string;
}

export interface RagDocRecord {
  id: string;
  title: string;
  category: "FACT_CHECK" | "SLANG_GLOSSARY" | "POLICY_RULE" | "CASE_PRECEDENT";
  language: string;
  content: string;
  sourceName: string | null;
  sourceUrl: string | null;
  hasEmbedding: boolean;
  similarity: number | null;
  createdAt: string;
}