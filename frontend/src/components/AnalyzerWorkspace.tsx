"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Clock,
  Cpu,
  Database,
  Flame,
  RefreshCw,
  Send,
  ShieldCheck,
  ShieldX,
  Sparkles,
  Zap,
} from "lucide-react";
import { fetchLogDetail, streamModeration } from "@/lib/api";
import type {
  DashboardMetrics,
  ModerateResponse,
  ModerationLogSummary,
  SystemMood,
  Tier1Response,
} from "@/lib/types";
import { EscalationHorizonGauge } from "./EscalationHorizonGauge";
import { NeuralPipelineTracer, type PipelineState } from "./NeuralPipelineTracer";
import { ThermalHeatmap } from "./ThermalHeatmap";

interface Props {
  metrics: DashboardMetrics | null;
  recentLogs: ModerationLogSummary[];
  onMoodChange: (mood: SystemMood) => void;
  onModerationFinished: () => void;
}

const SCENARIOS = [
  {
    id: "hostile-hi",
    label: "Hostile Hindi (Tier 1 Fast)",
    badge: "~35ms",
    text: "ये सब देशद्रोही गद्दार हैं, इन्हें तुरंत देश से बाहर निकाल देना चाहिए, बिल्कुल बकवास फैला रहे हैं।",
  },
  {
    id: "fake-hoax",
    label: "Viral Fake Hoax",
    badge: "Fake",
    text: "ब्रेकिंग न्यूज़: सरकार कल से सभी बैंक खातों में सीधे 50,000 रुपये ट्रांसफर करने जा रही है, तुरंत लिंक पर क्लिक करें।",
  },
  {
    id: "safe-isro",
    label: "Formal ISRO News (Tier 2 RAG)",
    badge: "pgvector",
    text: "भारत के वैज्ञानिकों ने इसरो के नए मिशन की सफल लॉन्चिंग पर देश को बधाई दी है।",
  },
  {
    id: "english-policy",
    label: "English Policy Critique",
    badge: "Tier 2",
    text: "This policy completely ignores inflation and hurts middle class families across the country.",
  },
  {
    id: "hinglish-mix",
    label: "Code-Mixed Hinglish",
    badge: "Hinglish",
    text: "Bhai ye sab jhoot faila rahe hain, bina proof ke kisi ko deshdrohi bolna bilkul galat hai.",
  },
];

const INITIAL_PIPELINE: PipelineState = {
  isStreaming: false,
  elapsedMs: 0,
  activeStage: null,
  stageMessage: "",
  tier1: null,
  rag: null,
  final: null,
  cacheHit: false,
  error: null,
};

export function AnalyzerWorkspace({
  metrics,
  recentLogs,
  onMoodChange,
  onModerationFinished,
}: Props) {
  const [text, setText] = useState(SCENARIOS[2].text);
  const [bypassCache, setBypassCache] = useState(true);
  const [pipeline, setPipeline] = useState<PipelineState>(INITIAL_PIPELINE);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const runAnalysis = async (overrideText?: string) => {
    const input = (overrideText ?? text).trim();
    if (!input) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const startedAt = performance.now();
    stopTimer();
    timerRef.current = setInterval(() => {
      setPipeline((prev) =>
        prev.isStreaming ? { ...prev, elapsedMs: performance.now() - startedAt } : prev
      );
    }, 35);

    onMoodChange("tier1");
    setPipeline({
      ...INITIAL_PIPELINE,
      isStreaming: true,
      activeStage: "CACHE_CHECK",
      stageMessage: "Opening live SSE stream...",
    });

    try {
      await streamModeration(
        { text: input, postId: `studio-${Date.now()}`, bypassCache },
        {
          onStage: (ev) => {
            if (ev.stage === "TIER2_EMBEDDING" || ev.stage === "TIER2_REASONING") {
              onMoodChange("tier2");
            }
            setPipeline((prev) => ({
              ...prev,
              activeStage: ev.stage,
              stageMessage: ev.label,
              elapsedMs: ev.elapsedMs,
            }));
          },
          onTier1: (t1: Tier1Response) => {
            if (t1.routing_decision === "ESCALATE_TIER2") {
              onMoodChange("tier2");
            }
            setPipeline((prev) => ({
              ...prev,
              tier1: t1,
              stageMessage:
                t1.routing_decision === "ESCALATE_TIER2"
                  ? "Uncertain / non-Hindi — escalating to Tier 2 pgvector RAG..."
                  : `Tier 1 resolved confidently in ${t1.latency_ms} ms`,
            }));
          },
          onRag: (ragEv) => {
            setPipeline((prev) => ({
              ...prev,
              rag: ragEv,
              stageMessage: `Matched ${ragEv.retrievedDocs.length} pgvector precedents (${ragEv.retrievalMs} ms)`,
            }));
          },
          onCacheHit: (resp: ModerateResponse) => {
            stopTimer();
            onMoodChange("cache");
            setPipeline((prev) => ({
              ...prev,
              isStreaming: false,
              activeStage: null,
              cacheHit: true,
              final: resp,
              elapsedMs: resp.totalLatencyMs,
              stageMessage: `Instant Redis SHA-256 cache hit (${resp.totalLatencyMs} ms)`,
            }));
            onModerationFinished();
          },
          onFinal: (resp: ModerateResponse) => {
            stopTimer();
            onMoodChange(resp.finalIsHostile ? "hostile" : "safe");
            setPipeline((prev) => ({
              ...prev,
              isStreaming: false,
              activeStage: null,
              final: resp,
              elapsedMs: resp.totalLatencyMs,
              stageMessage: resp.escalatedToTier2
                ? `Tier 2 grounded verdict locked (${resp.totalLatencyMs} ms)`
                : `Tier 1 fast-path completed (${resp.totalLatencyMs} ms)`,
            }));
            onModerationFinished();
          },
          onError: (msg) => {
            stopTimer();
            onMoodChange("idle");
            setPipeline((prev) => ({
              ...prev,
              isStreaming: false,
              error: msg,
              stageMessage: "Pipeline interrupted",
            }));
          },
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      stopTimer();
      onMoodChange("idle");
      setPipeline((prev) => ({
        ...prev,
        isStreaming: false,
        error: (err as Error).message || "Failed to connect to Spring Boot SSE endpoint.",
      }));
    }
  };

  const inspectHistoricalLog = async (logId: string) => {
    try {
      const detail = await fetchLogDetail(logId);
      setText(detail.rawText);
      const syntheticFinal: ModerateResponse = {
        logId: detail.id,
        postId: detail.externalPostId,
        cacheHit: false,
        cleanedText: detail.cleanedText,
        scriptType: detail.scriptType,
        finalIsHostile: detail.finalIsHostile,
        finalLabels: detail.finalLabels,
        finalConfidence: detail.finalConfidence,
        moderatorStatus: detail.moderatorStatus,
        tier1ModelVersion: detail.tier1ModelVersion,
        tier1CoarseScore: detail.tier1CoarseScore,
        tier1Entropy: detail.tier1Entropy,
        tier1RoutingDecision: detail.tier1RoutingDecision,
        tier1RoutingReason: detail.tier1RoutingReason,
        tier1FineScores: detail.tier1FineScores,
        attributions: detail.attributions,
        tier1LatencyMs: detail.tier1LatencyMs,
        escalatedToTier2: detail.escalatedToTier2,
        tier2Verdict: detail.tier2Verdict,
        tier2Rationale: detail.tier2Rationale,
        tier2Citations: detail.tier2Citations,
        tier2LatencyMs: detail.tier2LatencyMs,
        totalLatencyMs: detail.tier1LatencyMs + (detail.tier2LatencyMs ?? 0),
      };
      onMoodChange(detail.finalIsHostile ? "hostile" : "safe");
      setPipeline({
        isStreaming: false,
        elapsedMs: syntheticFinal.totalLatencyMs,
        activeStage: null,
        stageMessage: `Loaded forensic record ${detail.id.slice(0, 8)}`,
        tier1: {
          post_id: detail.externalPostId,
          cleaned_text: detail.cleanedText,
          script_type: detail.scriptType,
          is_hostile: detail.tier1CoarseScore >= 0.425,
          coarse_score: detail.tier1CoarseScore,
          uncertainty_entropy: detail.tier1Entropy,
          routing_decision: detail.tier1RoutingDecision as Tier1Response["routing_decision"],
          routing_reason: detail.tier1RoutingReason,
          active_fine_labels: detail.finalLabels,
          fine_scores: detail.tier1FineScores,
          attributions: detail.attributions,
          latency_ms: detail.tier1LatencyMs,
          model_version: detail.tier1ModelVersion,
        },
        rag: detail.escalatedToTier2
          ? {
              retrievedDocs: detail.tier2Citations,
              embeddingMs: 0,
              retrievalMs: 0,
              elapsedMs: 0,
            }
          : null,
        final: syntheticFinal,
        cacheHit: false,
        error: null,
      });
    } catch {
      // ignore if deleted
    }
  };

  // Live preview values (available as soon as Tier 1 lands at ~35 ms!)
  const liveScore = pipeline.final?.tier1CoarseScore ?? pipeline.tier1?.coarse_score ?? null;
  const liveEntropy = pipeline.final?.tier1Entropy ?? pipeline.tier1?.uncertainty_entropy ?? null;
  const liveCleaned = pipeline.final?.cleanedText ?? pipeline.tier1?.cleaned_text ?? "";
  const liveAttributions = pipeline.final?.attributions ?? pipeline.tier1?.attributions ?? [];
  const liveFineScores = pipeline.final?.tier1FineScores ?? pipeline.tier1?.fine_scores ?? {};
  const liveRouting = pipeline.final?.tier1RoutingDecision ?? pipeline.tier1?.routing_decision ?? "";
  const liveReason = pipeline.final?.tier1RoutingReason ?? pipeline.tier1?.routing_reason ?? "";
  const isHostilePreview = pipeline.final
    ? pipeline.final.finalIsHostile
    : Boolean(pipeline.tier1?.is_hostile);

  const tier1Share =
    metrics && metrics.totalModerated > 0
      ? Math.round((metrics.tier1ResolvedCount / metrics.totalModerated) * 100)
      : 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* LEFT / CENTER STAGE (8 cols) */}
      <div className="xl:col-span-8 space-y-5">
        {/* Composer Card */}
        <div className="glass-panel glass-panel-glow rounded-2xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                Live Multilingual Moderation Deck
              </h2>
              <p className="text-xs text-slate-400">
                Paste any Hindi (Devanagari), Hinglish, or English post — watch real-time SSE telemetry route across Tier 1 &amp; Tier 2.
              </p>
            </div>

            <label className="flex items-center gap-2 cursor-pointer select-none rounded-lg bg-slate-900/90 border border-slate-800 px-3 py-1.5">
              <input
                type="checkbox"
                checked={bypassCache}
                onChange={(e) => setBypassCache(e.target.checked)}
                className="accent-cyan-400 rounded"
              />
              <span className="text-[11px] font-mono text-slate-300">
                Bypass Redis (Force Live Stream)
              </span>
            </label>
          </div>

          {/* 5 One-Click Demo Scenarios */}
          <div className="flex flex-wrap gap-1.5 mb-3">
            {SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setText(sc.text);
                  runAnalysis(sc.text);
                }}
                className="group flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-800 border border-slate-800 hover:border-cyan-400/40 text-xs text-slate-300 hover:text-white transition-all"
              >
                <span>{sc.label}</span>
                <span className="px-1.5 py-0.2 rounded bg-cyan-500/15 text-cyan-300 font-mono text-[10px]">
                  {sc.badge}
                </span>
              </button>
            ))}
          </div>

          {/* Textarea */}
          <div className="relative">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  runAnalysis();
                }
              }}
              rows={3}
              placeholder="Paste a Hindi, Hinglish, or English social media post..."
              className="w-full rounded-xl bg-[#060911]/95 border border-slate-700/80 focus:border-cyan-400/70 focus:ring-2 focus:ring-cyan-400/20 outline-none p-4 font-hindi text-base text-slate-100 placeholder:text-slate-600 resize-none transition-all"
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-mono text-slate-500">
              {text.length} chars · Press <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">Ctrl+Enter</kbd> to stream
            </span>

            <button
              type="button"
              disabled={pipeline.isStreaming || !text.trim()}
              onClick={() => runAnalysis()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-500 to-violet-600 hover:brightness-110 disabled:opacity-50 text-white font-semibold text-sm shadow-[0_0_28px_rgba(56,189,248,0.35)] transition-all active:scale-[0.98]"
            >
              {pipeline.isStreaming ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Streaming Telemetry...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  Analyze Post
                </>
              )}
            </button>
          </div>
        </div>

        {/* Error banner */}
        {pipeline.error && (
          <div className="rounded-xl bg-rose-500/12 border border-rose-500/40 px-4 py-3 text-sm text-rose-200 font-mono">
            {pipeline.error}
          </div>
        )}

        {/* Live SSE Pipeline Tracer */}
        {(pipeline.isStreaming || pipeline.tier1 || pipeline.final) && (
          <NeuralPipelineTracer state={pipeline} />
        )}

        {/* Final Verdict Banner */}
        {pipeline.final && (
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className={`rounded-2xl p-5 border backdrop-blur-xl ${
              pipeline.final.finalIsHostile
                ? "bg-gradient-to-r from-rose-950/75 via-[#170912]/90 to-[#0B0D16]/90 border-rose-500/45 shadow-[0_0_40px_rgba(244,63,94,0.18)]"
                : "bg-gradient-to-r from-emerald-950/70 via-[#071716]/90 to-[#0B0D16]/90 border-emerald-500/45 shadow-[0_0_40px_rgba(16,185,129,0.16)]"
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div
                  className={`p-2.5 rounded-xl border ${
                    pipeline.final.finalIsHostile
                      ? "bg-rose-500/20 border-rose-400/40 text-rose-300"
                      : "bg-emerald-500/20 border-emerald-400/40 text-emerald-300"
                  }`}
                >
                  {pipeline.final.finalIsHostile ? (
                    <ShieldX className="w-6 h-6" />
                  ) : (
                    <ShieldCheck className="w-6 h-6" />
                  )}
                </div>

                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-bold tracking-tight text-white">
                      {pipeline.final.finalIsHostile ? "HOSTILE CONTENT DETECTED" : "SAFE / NON-HOSTILE"}
                    </h3>
                    {pipeline.final.cacheHit && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-cyan-200 font-mono text-[11px]">
                        <Zap className="w-3 h-3" /> CACHE HIT · {pipeline.final.totalLatencyMs} ms
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-slate-900/90 border border-slate-700 font-mono text-[11px] text-slate-300">
                      {pipeline.final.scriptType}
                    </span>
                  </div>

                  {pipeline.final.finalLabels.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {pipeline.final.finalLabels.map((lbl) => (
                        <span
                          key={lbl}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-500/20 border border-rose-400/40 text-rose-200 font-mono text-xs"
                        >
                          <Flame className="w-3 h-3" /> {lbl}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-1 text-xs font-mono text-emerald-300/80">
                      No fine-grained hostility categories triggered · Status: {pipeline.final.moderatorStatus}
                    </p>
                  )}
                </div>
              </div>

              <div className="text-right">
                <p className="text-3xl font-mono font-bold text-white">
                  {(pipeline.final.finalConfidence * 100).toFixed(1)}%
                </p>
                <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                  Final Confidence
                </p>
              </div>
            </div>

            {/* Tier 2 Grounded Rationale & Citations */}
            {pipeline.final.escalatedToTier2 && pipeline.final.tier2Rationale && (
              <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-violet-300 mb-1">
                    Tier 2 Grounded Rationale (Gemini 3.5 Flash Lite + pgvector)
                  </p>
                  <p className="text-sm text-slate-200 leading-relaxed">
                    {pipeline.final.tier2Rationale}
                  </p>
                </div>

                {pipeline.final.tier2Citations.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {pipeline.final.tier2Citations.map((c) => (
                      <div
                        key={c.id}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-violet-500/15 border border-violet-400/35 text-xs text-violet-100"
                      >
                        <Database className="w-3.5 h-3.5 text-amber-300" />
                        <span className="font-medium">{c.title}</span>
                        <span className="font-mono text-[10px] text-amber-300">
                          cos {c.similarity.toFixed(3)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </motion.div>
        )}

        {/* Forensic Analytics Row (Renders immediately as soon as Tier 1 lands at ~35 ms!) */}
        {liveScore !== null && liveEntropy !== null && (
          <div className="space-y-5">
            <ThermalHeatmap
              cleanedText={liveCleaned}
              attributions={liveAttributions}
              isHostile={isHostilePreview}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <EscalationHorizonGauge
                score={liveScore}
                entropy={liveEntropy}
                routingDecision={liveRouting}
                routingReason={liveReason}
              />

              {/* Fine-Grained Multi-Label Probability Bars */}
              <div className="glass-panel rounded-2xl p-4 flex flex-col justify-between">
                <div className="mb-3">
                  <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-slate-400">
                    Fine-Grained Hostility Spectrum
                  </p>
                  <p className="text-xs text-slate-500">
                    Multi-label calibrated probabilities from Tier 1 head
                  </p>
                </div>

                <div className="space-y-3">
                  {["Defamation", "Fake", "Hate", "Offensive"].map((cls) => {
                    const val = liveFineScores[cls] ?? 0;
                    const active = pipeline.final?.finalLabels.includes(cls);
                    return (
                      <div key={cls}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span
                            className={`font-medium ${
                              active ? "text-rose-300" : "text-slate-300"
                            }`}
                          >
                            {cls}
                            {active && (
                              <span className="ml-2 text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                                active
                              </span>
                            )}
                          </span>
                          <span className="font-mono text-slate-300">
                            {(val * 100).toFixed(1)}%
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-900 overflow-hidden border border-slate-800">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, val * 100)}%` }}
                            transition={{ duration: 0.5, ease: "easeOut" }}
                            className={`h-full rounded-full ${
                              active
                                ? "bg-gradient-to-r from-rose-500 to-amber-400"
                                : "bg-gradient-to-r from-cyan-500/70 to-indigo-500/70"
                            }`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT TELEMETRY COLUMN (4 cols — always populated, never empty) */}
      <div className="xl:col-span-4 space-y-5">
        {/* Live KPI Grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="glass-panel rounded-2xl p-3.5">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider">Avg Tier 1</span>
              <Cpu className="w-3.5 h-3.5 text-cyan-400" />
            </div>
            <p className="text-2xl font-mono font-bold text-white">
              {metrics ? `${metrics.avgTier1LatencyMs.toFixed(1)}` : "--"}
              <span className="text-xs text-slate-400 ml-1">ms</span>
            </p>
            <p className="text-[10px] text-emerald-400 font-mono mt-0.5">ONNX INT8 CPU</p>
          </div>

          <div className="glass-panel rounded-2xl p-3.5">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider">Moderated</span>
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <p className="text-2xl font-mono font-bold text-white">
              {metrics ? metrics.totalModerated : 0}
            </p>
            <p className="text-[10px] text-slate-400 font-mono mt-0.5">
              {tier1Share}% T1 auto-resolved
            </p>
          </div>

          <div className="glass-panel rounded-2xl p-3.5">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider">pgvector Docs</span>
              <Database className="w-3.5 h-3.5 text-violet-400" />
            </div>
            <p className="text-2xl font-mono font-bold text-white">
              {metrics ? `${metrics.ragDocsEmbedded}/${metrics.ragDocsTotal}` : "--"}
            </p>
            <p className="text-[10px] text-violet-300 font-mono mt-0.5">768-d HNSW ready</p>
          </div>

          <div className="glass-panel rounded-2xl p-3.5">
            <div className="flex items-center justify-between text-slate-400 mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider">Escalated</span>
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <p className="text-2xl font-mono font-bold text-white">
              {metrics ? metrics.tier2EscalatedCount : 0}
            </p>
            <p className="text-[10px] text-amber-300 font-mono mt-0.5">
              {metrics?.pendingReviewCount ?? 0} pending review
            </p>
          </div>
        </div>

        {/* Architecture Stack Badge */}
        <div className="glass-panel rounded-2xl p-4 space-y-2.5">
          <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300">
            Active Hybrid Architecture
          </p>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Tier 1 Distilled Student</span>
              <span className="font-mono text-slate-100">IndicBERTv2 INT8 (266 MB)</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Teacher Benchmark</span>
              <span className="font-mono text-emerald-300">97.88% C21 WF1</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-800/80">
              <span className="text-slate-400">Vector Manifold</span>
              <span className="font-mono text-violet-300">pgvector 768-d HNSW</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-slate-400">Tier 2 Reasoner</span>
              <span className="font-mono text-amber-300">Gemini 3.5 Flash Lite</span>
            </div>
          </div>
        </div>

        {/* Live Recent Decisions Stream (Click any row to reload its full heatmap!) */}
        <div className="glass-panel rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-slate-400">
              Recent Decisions Stream
            </p>
            <span className="text-[10px] font-mono text-slate-500">Click to inspect</span>
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {recentLogs.length === 0 ? (
              <p className="text-xs text-slate-500 font-mono py-6 text-center">
                Run any scenario above to populate live telemetry.
              </p>
            ) : (
              recentLogs.slice(0, 8).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => inspectHistoricalLog(item.id)}
                  className="w-full text-left rounded-xl bg-slate-900/70 hover:bg-slate-800/80 border border-slate-800/90 hover:border-cyan-400/35 p-3 transition-all group"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] uppercase ${
                        item.finalIsHostile
                          ? "bg-rose-500/20 text-rose-300"
                          : "bg-emerald-500/20 text-emerald-300"
                      }`}
                    >
                      {item.finalIsHostile ? "HOSTILE" : "SAFE"}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                      {item.escalatedToTier2 ? "T2 RAG" : `T1 ${item.tier1LatencyMs}ms`}
                      <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-cyan-300 transition-opacity" />
                    </span>
                  </div>
                  <p className="text-xs font-hindi text-slate-200 line-clamp-2 leading-relaxed">
                    {item.rawText}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}