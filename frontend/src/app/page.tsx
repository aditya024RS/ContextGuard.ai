"use client";

import { useCallback, useEffect, useState } from "react";
import { AmbientAurora } from "@/components/AmbientAurora";
import { AnalyzerWorkspace } from "@/components/AnalyzerWorkspace";
import { SidebarRail } from "@/components/SidebarRail";
import { fetchLogs, fetchMetrics, fetchStackHealth } from "@/lib/api";
import type {
  DashboardMetrics,
  ModerationLogSummary,
  NavTab,
  StackHealthResponse,
  SystemMood,
} from "@/lib/types";

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<NavTab>("analyzer");
  const [mood, setMood] = useState<SystemMood>("idle");
  const [health, setHealth] = useState<StackHealthResponse | null>(null);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentLogs, setRecentLogs] = useState<ModerationLogSummary[]>([]);

  const refreshTelemetry = useCallback(async () => {
    try {
      const [h, m, logs] = await Promise.all([
        fetchStackHealth(),
        fetchMetrics(),
        fetchLogs("all", 15),
      ]);
      setHealth(h);
      setMetrics(m);
      setRecentLogs(logs);
    } catch {
      // Backend still starting or unreachable
    }
  }, []);

  useEffect(() => {
    refreshTelemetry();
    const interval = setInterval(refreshTelemetry, 12000);
    return () => clearInterval(interval);
  }, [refreshTelemetry]);

  return (
    <main className="relative min-h-screen p-4 lg:p-6">
      <AmbientAurora mood={mood} />

      <div className="max-w-[1520px] mx-auto flex flex-col lg:flex-row gap-5">
        <SidebarRail
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          health={health}
        />

        <section className="flex-1 min-w-0">
          {activeTab === "analyzer" ? (
            <AnalyzerWorkspace
              metrics={metrics}
              recentLogs={recentLogs}
              onMoodChange={setMood}
              onModerationFinished={refreshTelemetry}
            />
          ) : (
            <div className="glass-panel rounded-2xl p-10 text-center space-y-2">
              <p className="text-xs font-mono uppercase tracking-[0.2em] text-cyan-300">
                Phase 4B Module Ready
              </p>
              <h2 className="text-xl font-semibold text-white">
                {activeTab === "audit"
                  ? "Forensic Audit Queue & Human-in-the-Loop Override"
                  : activeTab === "vault"
                  ? "pgvector 768-dim Knowledge Vault"
                  : "Thesis Benchmarks & Ablation Showcase"}
              </h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Verify the live Neural Analyzer first — next we plug in all three secondary command views plus the Nginx Docker gateway.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}