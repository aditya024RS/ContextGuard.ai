"use client";

import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Cpu, Database, Sparkles, Zap, CheckCircle2, Radio } from "lucide-react";
import type { ModerateResponse, SseRagEvent, SseStageEvent, Tier1Response } from "@/lib/types";

export interface PipelineState {
  isStreaming: boolean;
  elapsedMs: number;
  activeStage: string | null;
  stageMessage: string;
  tier1: Tier1Response | null;
  rag: SseRagEvent | null;
  final: ModerateResponse | null;
  cacheHit: boolean;
  error: string | null;
}

function VectorConstellationCanvas({
  rag,
  isSearching,
}: {
  rag: SseRagEvent | null;
  isSearching: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const dpr = window.devicePixelRatio || 1;
    const width = 520;
    const height = 165;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    // Deterministic drifting background embedding points (768-dim projection feel)
    const stars = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 73 + 29) % (width - 40)) + 20,
      y: ((i * 47 + 19) % (height - 30)) + 15,
      vx: ((i % 5) - 2) * 0.14,
      vy: (((i + 2) % 5) - 2) * 0.12,
      r: (i % 3) * 0.6 + 1.1,
    }));

    const anchors = [
      { x: width * 0.76, y: height * 0.26 },
      { x: width * 0.84, y: height * 0.56 },
      { x: width * 0.72, y: height * 0.80 },
    ];

    let frame = 0;
    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      // Background manifold points
      for (const s of stars) {
        s.x += s.vx;
        s.y += s.vy;
        if (s.x < 10 || s.x > width - 10) s.vx *= -1;
        if (s.y < 10 || s.y > height - 10) s.vy *= -1;

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(148, 163, 184, 0.28)";
        ctx.fill();
      }

      const cx = width * 0.22;
      const cy = height * 0.52;

      // Radar pulse rings emitting from query vector
      for (let rIdx = 0; rIdx < 3; rIdx++) {
        const progress = ((frame * 0.015 + rIdx * 0.33) % 1);
        const radius = 12 + progress * 115;
        const alpha = (1 - progress) * (isSearching ? 0.55 : 0.25);
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(167, 139, 250, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }

      // Glowing laser tethers to matched pgvector documents
      const docs = rag?.retrievedDocs ?? [];
      docs.slice(0, 3).forEach((doc, idx) => {
        const target = anchors[idx];
        const grad = ctx.createLinearGradient(cx, cy, target.x, target.y);
        grad.addColorStop(0, "rgba(56, 189, 248, 0.9)");
        grad.addColorStop(0.5, "rgba(168, 85, 247, 0.85)");
        grad.addColorStop(1, "rgba(251, 191, 36, 0.95)");

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(target.x, target.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // Moving energy packet along tether
        const t = ((frame * 0.025 + idx * 0.3) % 1);
        const px = cx + (target.x - cx) * t;
        const py = cy + (target.y - cy) * t;
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = "#fef08a";
        ctx.fill();

        // Target document node
        ctx.beginPath();
        ctx.arc(target.x, target.y, 6, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(251, 191, 36, 0.25)";
        ctx.fill();
        ctx.beginPath();
        ctx.arc(target.x, target.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = "#fbbf24";
        ctx.fill();

        // Similarity score pill
        ctx.font = "600 10px monospace";
        ctx.fillStyle = "#fde68a";
        ctx.fillText(`cos ${doc.similarity.toFixed(3)}`, target.x + 11, target.y + 3);
      });

      // Central query beacon
      ctx.beginPath();
      ctx.arc(cx, cy, 11, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.22)";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.font = "600 10px monospace";
      ctx.fillStyle = "#bae6fd";
      ctx.fillText("QUERY 768-D", cx - 32, cy + 25);

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, [rag, isSearching]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-[165px] rounded-xl bg-[#04060B] border border-violet-500/25"
    />
  );
}

export function NeuralPipelineTracer({ state }: { state: PipelineState }) {
  const escalated =
    state.tier1?.routing_decision === "ESCALATE_TIER2" ||
    state.activeStage === "TIER2_EMBEDDING" ||
    state.activeStage === "TIER2_REASONING" ||
    Boolean(state.rag);

  const steps = [
    {
      id: "cache",
      title: "Redis Prism",
      sub: state.cacheHit ? "SHA-256 HIT" : "SHA-256 Miss",
      icon: Zap,
      done: Boolean(state.tier1 || state.cacheHit || state.final),
      active: state.activeStage === "CACHE_CHECK",
      accent: "cyan",
    },
    {
      id: "tier1",
      title: "Tier 1 ONNX INT8",
      sub: state.tier1
        ? `${state.tier1.latency_ms} ms · ${(state.tier1.coarse_score * 100).toFixed(1)}%`
        : "IndicBERTv2",
      icon: Cpu,
      done: Boolean(state.tier1),
      active: state.activeStage === "TIER1_RUNNING",
      accent: "sky",
    },
    {
      id: "pgvector",
      title: "pgvector HNSW",
      sub: state.rag
        ? `${state.rag.retrievedDocs.length} matches · ${state.rag.retrievalMs} ms`
        : escalated
        ? "Scanning 768-d..."
        : "Bypassed (Fast Path)",
      icon: Database,
      done: Boolean(state.rag),
      active: state.activeStage === "TIER2_EMBEDDING",
      dimmed: !escalated && Boolean(state.final),
      accent: "violet",
    },
    {
      id: "gemini",
      title: "Tier 2 Gemini RAG",
      sub: state.final?.escalatedToTier2
        ? `${state.final.tier2Verdict ?? "RESOLVED"} · ${state.final.tier2LatencyMs ?? 0} ms`
        : escalated
        ? "Synthesizing..."
        : "Zero LLM Cost",
      icon: Sparkles,
      done: Boolean(state.final && state.final.escalatedToTier2),
      active: state.activeStage === "TIER2_REASONING",
      dimmed: !escalated && Boolean(state.final),
      accent: "amber",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel glass-panel-glow rounded-2xl p-5 overflow-hidden relative"
    >
      {/* Animated top shimmer bar while streaming */}
      {state.isStreaming && (
        <div className="absolute top-0 left-0 right-0 h-[2px] overflow-hidden bg-slate-800">
          <div className="h-full w-1/2 bg-gradient-to-r from-transparent via-cyan-400 to-violet-400 animate-scan-sweep" />
        </div>
      )}

      {/* Header bar with real-time telemetry stopwatch */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2.5">
          <span className="relative flex h-2.5 w-2.5">
            {state.isStreaming && (
              <span className="absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75 animate-ping" />
            )}
            <span
              className={`relative inline-flex rounded-full h-2.5 w-2.5 ${
                state.cacheHit
                  ? "bg-cyan-400"
                  : state.isStreaming
                  ? "bg-violet-400"
                  : "bg-emerald-400"
              }`}
            />
          </span>
          <p className="text-xs font-mono uppercase tracking-[0.2em] text-slate-300">
            Live SSE Neural Pipeline Tracer
          </p>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono text-slate-400 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-cyan-400" />
            {state.stageMessage || "Awaiting telemetry..."}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700/80 font-mono text-xs text-cyan-300">
            {state.final
              ? `${state.final.totalLatencyMs.toFixed(1)} ms`
              : `${state.elapsedMs.toFixed(0)} ms`}
          </span>
        </div>
      </div>

      {/* 4-Stage Interactive Circuit */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {steps.map((step) => {
          const Icon = step.icon;
          const borderClass = step.active
            ? "border-violet-400/70 bg-violet-500/12 shadow-[0_0_24px_rgba(139,92,246,0.22)]"
            : step.done
            ? "border-emerald-500/40 bg-emerald-500/8"
            : step.dimmed
            ? "border-slate-800/60 bg-slate-950/40 opacity-45"
            : "border-slate-800 bg-slate-900/55";

          return (
            <div
              key={step.id}
              className={`rounded-xl border p-3 transition-all duration-300 ${borderClass}`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2">
                  <Icon
                    className={`w-4 h-4 ${
                      step.active
                        ? "text-violet-300 animate-pulse"
                        : step.done
                        ? "text-emerald-300"
                        : "text-slate-400"
                    }`}
                  />
                  <span className="text-xs font-semibold text-slate-100">
                    {step.title}
                  </span>
                </div>
                {step.done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
              </div>
              <p className="text-[11px] font-mono text-slate-400 truncate">{step.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Tier 2 Vector Constellation Chamber (opens smoothly only on escalation) */}
      <AnimatePresence>
        {escalated && !state.cacheHit && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.35 }}
            className="mt-4 pt-4 border-t border-slate-800/80 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
          >
            <div className="lg:col-span-7">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-violet-300">
                  768-Dim pgvector Cosine Manifold
                </span>
                {state.rag && (
                  <span className="text-[10px] font-mono text-amber-300">
                    Embed {state.rag.embeddingMs} ms · HNSW {state.rag.retrievalMs} ms
                  </span>
                )}
              </div>
              <VectorConstellationCanvas
                rag={state.rag}
                isSearching={state.activeStage === "TIER2_EMBEDDING"}
              />
            </div>

            <div className="lg:col-span-5 space-y-2">
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-slate-400">
                Retrieved Semantic Precedents
              </p>
              {state.rag && state.rag.retrievedDocs.length > 0 ? (
                state.rag.retrievedDocs.map((doc, idx) => (
                  <motion.div
                    key={doc.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: idx * 0.08 }}
                    className="rounded-lg bg-slate-900/90 border border-violet-500/25 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-slate-100 truncate">
                        {doc.title}
                      </p>
                      <p className="text-[10px] font-mono text-slate-400">
                        {doc.category} · {doc.sourceName}
                      </p>
                    </div>
                    <span className="shrink-0 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 font-mono text-[11px] text-amber-300">
                      {doc.similarity.toFixed(3)}
                    </span>
                  </motion.div>
                ))
              ) : (
                <div className="rounded-lg bg-slate-950/70 border border-slate-800 px-3 py-4 text-xs font-mono text-slate-400 animate-pulse">
                  Projecting query into 768-dim vector space...
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}