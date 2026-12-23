"use client";

import { Activity, BarChart3, BookOpen, ShieldAlert, Sparkles } from "lucide-react";
import type { NavTab, StackHealthResponse } from "@/lib/types";

interface Props {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  health: StackHealthResponse | null;
}

const NAV_ITEMS: { id: NavTab; label: string; desc: string; icon: typeof Sparkles }[] = [
  { id: "analyzer", label: "Neural Analyzer", desc: "Live SSE Two-Tier Engine", icon: Sparkles },
  { id: "audit", label: "Forensic Queue", desc: "Human-in-the-Loop Reviews", icon: ShieldAlert },
  { id: "vault", label: "pgvector Vault", desc: "768-d Knowledge Base", icon: BookOpen },
  { id: "benchmarks", label: "Thesis Benchmarks", desc: "Ablation & ONNX Proof", icon: BarChart3 },
];

export function SidebarRail({ activeTab, onSelectTab, health }: Props) {
  const nodes = [
    { label: "ONNX INT8", ok: health?.mlService === "UP" },
    { label: "Spring Boot", ok: health?.backend === "UP" },
    { label: "pgvector", ok: health?.postgres === "UP" },
    { label: "Redis Cache", ok: health?.redis === "UP" },
  ];

  return (
    <aside className="w-full lg:w-[260px] shrink-0 glass-panel rounded-2xl p-4 flex flex-col justify-between gap-6">
      <div>
        {/* Brand mark */}
        <div className="flex items-center gap-3 pb-5 border-b border-slate-800/80">
          <div className="relative h-10 w-10 rounded-xl bg-gradient-to-br from-cyan-400 via-indigo-500 to-violet-600 p-[1px] shadow-[0_0_25px_rgba(56,189,248,0.35)]">
            <div className="h-full w-full rounded-[11px] bg-[#070B14] flex items-center justify-center">
              <Activity className="w-5 h-5 text-cyan-300" />
            </div>
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight text-white">
              ContextGuard
            </h1>
            <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-cyan-300/80">
              Neural Studio v1.0
            </p>
          </div>
        </div>

        {/* Navigation */}
        <nav className="mt-4 space-y-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full text-left rounded-xl px-3 py-2.5 transition-all flex items-center gap-3 border ${
                  isActive
                    ? "bg-gradient-to-r from-cyan-500/15 via-indigo-500/10 to-transparent border-cyan-400/35 text-white shadow-[0_0_20px_rgba(56,189,248,0.12)]"
                    : "border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-800/45"
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? "text-cyan-300" : "text-slate-500"
                  }`}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium leading-tight">{item.label}</p>
                  <p className="text-[11px] text-slate-500 truncate">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Live Infrastructure Heartbeat Card */}
      <div className="rounded-xl bg-[#060912]/90 border border-slate-800/90 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-[0.18em] text-slate-400">
            Live Stack Pulse
          </span>
          <span className="text-[10px] font-mono text-emerald-400">
            {health ? "SYNCED" : "PROBING"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          {nodes.map((n) => (
            <div
              key={n.label}
              className="flex items-center gap-2 rounded-lg bg-slate-900/75 px-2 py-1.5 border border-slate-800/80"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                {n.ok && (
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 animate-ping" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    n.ok ? "bg-emerald-400" : "bg-rose-500"
                  }`}
                />
              </span>
              <span className="text-[11px] font-mono text-slate-300 truncate">
                {n.label}
              </span>
            </div>
          ))}
        </div>

        <p className="text-[10px] font-mono text-slate-500 truncate pt-1 border-t border-slate-800/80">
          {health?.mlModelVersion || "indicbertv2-distilled-int8"}
        </p>
      </div>
    </aside>
  );
}