"use client";

import { motion } from "framer-motion";

interface Props {
  score: number; // 0..1
  entropy: number; // 0..1
  routingDecision: string;
  routingReason: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 180) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startPct: number, endPct: number) {
  const start = polarToCartesian(cx, cy, r, startPct * 180);
  const end = polarToCartesian(cx, cy, r, endPct * 180);
  const largeArc = endPct - startPct > 0.5 ? 1 : 0;
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function EscalationHorizonGauge({
  score,
  entropy,
  routingDecision,
  routingReason,
}: Props) {
  const clamped = Math.max(0, Math.min(1, score));
  const needleAngle = -90 + clamped * 180;
  const inEscalationBand = clamped >= 0.25 && clamped <= 0.75;
  const escalated = routingDecision === "ESCALATE_TIER2";

  const needleColor = escalated
    ? "#a78bfa"
    : clamped >= 0.425
    ? "#fb7185"
    : "#34d399";

  const thresholdPos = polarToCartesian(140, 132, 102, 0.425 * 180);

  return (
    <div className="glass-panel rounded-2xl p-4 flex flex-col justify-between">
      <div className="flex items-center justify-between mb-1">
        <div>
          <p className="text-[11px] font-mono uppercase tracking-[0.18em] text-slate-400">
            Escalation Horizon
          </p>
          <p className="text-xs text-slate-500">
            Tier 1 Confidence &amp; Uncertainty Band
          </p>
        </div>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-wider border ${
            escalated
              ? "bg-violet-500/15 text-violet-300 border-violet-400/35"
              : clamped >= 0.425
              ? "bg-rose-500/15 text-rose-300 border-rose-400/35"
              : "bg-emerald-500/15 text-emerald-300 border-emerald-400/35"
          }`}
        >
          {escalated ? "Tier 2 Escalated" : "Tier 1 Resolved"}
        </span>
      </div>

      <div className="relative flex flex-col items-center">
        <svg viewBox="0 0 280 156" className="w-full max-w-[265px] overflow-visible">
          <defs>
            <linearGradient id="bandViolet" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.85" />
              <stop offset="50%" stopColor="#c084fc" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.85" />
            </linearGradient>
            <filter id="softGlow">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Safe zone 0.00 - 0.25 */}
          <path
            d={describeArc(140, 132, 102, 0.0, 0.245)}
            fill="none"
            stroke="#10b981"
            strokeWidth="12"
            strokeLinecap="round"
            opacity="0.55"
          />

          {/* Violet Tier 2 Uncertainty Band 0.25 - 0.75 */}
          <path
            d={describeArc(140, 132, 102, 0.255, 0.745)}
            fill="none"
            stroke="url(#bandViolet)"
            strokeWidth={inEscalationBand ? "15" : "12"}
            strokeLinecap="round"
            filter={inEscalationBand ? "url(#softGlow)" : undefined}
            opacity={inEscalationBand ? "1" : "0.65"}
          />

          {/* Hostile zone 0.75 - 1.00 */}
          <path
            d={describeArc(140, 132, 102, 0.755, 1.0)}
            fill="none"
            stroke="#f43f5e"
            strokeWidth="12"
            strokeLinecap="round"
            opacity="0.6"
          />

          {/* Threshold tick at 0.425 */}
          <circle
            cx={thresholdPos.x}
            cy={thresholdPos.y}
            r="3.5"
            fill="#e2e8f0"
            stroke="#05070C"
            strokeWidth="1.5"
          />

          {/* Scale labels */}
          <text x="26" y="149" fill="#64748b" fontSize="9" fontFamily="monospace">
            0.00 SAFE
          </text>
          <text x="140" y="18" textAnchor="middle" fill="#c4b5fd" fontSize="9" fontFamily="monospace">
            [0.25 – 0.75] TIER 2 BAND
          </text>
          <text x="256" y="149" textAnchor="end" fill="#64748b" fontSize="9" fontFamily="monospace">
            1.00 HOSTILE
          </text>

          {/* Animated Needle */}
          <motion.g
            initial={{ rotate: -90 }}
            animate={{ rotate: needleAngle }}
            transition={{ type: "spring", stiffness: 110, damping: 14 }}
            style={{ transformOrigin: "140px 132px" }}
          >
            <line
              x1="140"
              y1="132"
              x2="140"
              y2="42"
              stroke={needleColor}
              strokeWidth="3"
              strokeLinecap="round"
              filter="url(#softGlow)"
            />
            <circle cx="140" cy="42" r="4" fill={needleColor} />
          </motion.g>

          {/* Center Pivot */}
          <circle cx="140" cy="132" r="8" fill="#0f172a" stroke={needleColor} strokeWidth="2.5" />
        </svg>

        <div className="flex items-baseline gap-4 -mt-3">
          <div className="text-center">
            <p className="text-2xl font-mono font-semibold text-white">
              {(clamped * 100).toFixed(1)}%
            </p>
            <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
              Coarse P(Hostile)
            </p>
          </div>
          <div className="h-7 w-px bg-slate-800" />
          <div className="text-center">
            <p className="text-2xl font-mono font-semibold text-cyan-300">
              {entropy.toFixed(3)}
            </p>
            <p className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
              Shannon Entropy
            </p>
          </div>
        </div>
      </div>

      <p className="mt-3 text-[11px] font-mono text-slate-400 text-center truncate border-t border-slate-800/80 pt-2">
        Reason: <span className="text-slate-200">{routingReason}</span>
      </p>
    </div>
  );
}