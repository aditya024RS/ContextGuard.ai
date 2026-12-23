"use client";

import { useState } from "react";
import type { TokenAttribution } from "@/lib/types";

interface Props {
  cleanedText: string;
  attributions: TokenAttribution[];
  isHostile: boolean;
}

interface Segment {
  text: string;
  attribution?: TokenAttribution;
}

function buildSegments(text: string, attributions: TokenAttribution[]): Segment[] {
  if (!text) return [];
  if (!attributions || attributions.length === 0) return [{ text }];

  const valid = [...attributions]
    .filter((a) => a.start >= 0 && a.end <= text.length && a.end > a.start)
    .sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let cursor = 0;

  for (const attr of valid) {
    if (attr.start < cursor) continue; // skip overlapping span
    if (attr.start > cursor) {
      segments.push({ text: text.slice(cursor, attr.start) });
    }
    segments.push({
      text: text.slice(attr.start, attr.end),
      attribution: attr,
    });
    cursor = attr.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }
  return segments;
}

export function ThermalHeatmap({ cleanedText, attributions, isHostile }: Props) {
  const [hovered, setHovered] = useState<TokenAttribution | null>(null);
  const segments = buildSegments(cleanedText, attributions);

  const getHeatStyle = (weight: number) => {
    const intensity = Math.max(0.18, Math.min(1, weight));
    if (isHostile) {
      return {
        backgroundColor: `rgba(244, 63, 94, ${(intensity * 0.34).toFixed(2)})`,
        borderBottom: `2px solid rgba(251, 113, 133, ${(0.35 + intensity * 0.65).toFixed(2)})`,
        boxShadow: intensity > 0.65 ? `0 0 18px rgba(244, 63, 94, 0.35)` : "none",
      };
    }
    return {
      backgroundColor: `rgba(56, 189, 248, ${(intensity * 0.28).toFixed(2)})`,
      borderBottom: `2px solid rgba(56, 189, 248, ${(0.35 + intensity * 0.65).toFixed(2)})`,
      boxShadow: intensity > 0.65 ? `0 0 18px rgba(56, 189, 248, 0.28)` : "none",
    };
  };

  return (
    <div className="glass-panel rounded-2xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-slate-400">
            Inline Thermal Attribution Map
          </p>
          <p className="text-xs text-slate-500">
            Attention-pooling weights extracted live from ONNX INT8 (0 ms extra latency)
          </p>
        </div>
        <div className="h-6 flex items-center">
          {hovered ? (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-slate-800/90 border border-slate-700 text-cyan-200">
              “{hovered.token}” · weight {hovered.weight.toFixed(3)} · [{hovered.start}:{hovered.end}]
            </span>
          ) : (
            <span className="text-[11px] font-mono text-slate-500">
              Hover highlighted words to inspect weight
            </span>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-[#060911]/90 border border-slate-800/90 p-4 font-hindi text-[17px] leading-9 text-slate-100">
        {segments.map((seg, i) =>
          seg.attribution ? (
            <span
              key={`${seg.attribution.start}-${i}`}
              onMouseEnter={() => setHovered(seg.attribution!)}
              onMouseLeave={() => setHovered(null)}
              style={getHeatStyle(seg.attribution.weight)}
              className="inline-block rounded-md px-1.5 py-0.5 mx-0.5 transition-transform duration-150 hover:scale-[1.04] cursor-crosshair text-white"
            >
              {seg.text}
            </span>
          ) : (
            <span key={i} className="text-slate-300">
              {seg.text}
            </span>
          )
        )}
      </div>

      {attributions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {attributions.slice(0, 6).map((a) => (
            <button
              key={`${a.token}-${a.start}`}
              type="button"
              onMouseEnter={() => setHovered(a)}
              onMouseLeave={() => setHovered(null)}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 border border-slate-800 hover:border-cyan-400/40 text-xs transition-colors"
            >
              <span className="font-hindi text-slate-200">{a.token}</span>
              <span
                className={`font-mono text-[10px] ${
                  isHostile ? "text-rose-300" : "text-cyan-300"
                }`}
              >
                {a.weight.toFixed(2)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}