"use client";

import type { SystemMood } from "@/lib/types";

const MOOD_PALETTES: Record<
  SystemMood,
  { orbA: string; orbB: string; orbC: string }
> = {
  idle: {
    orbA: "from-cyan-500/20 via-sky-500/10 to-transparent",
    orbB: "from-indigo-600/20 via-violet-600/10 to-transparent",
    orbC: "from-blue-500/12 to-transparent",
  },
  tier1: {
    orbA: "from-cyan-400/28 via-teal-500/12 to-transparent",
    orbB: "from-blue-600/22 via-cyan-600/10 to-transparent",
    orbC: "from-sky-400/18 to-transparent",
  },
  tier2: {
    orbA: "from-violet-500/30 via-fuchsia-500/14 to-transparent",
    orbB: "from-amber-500/22 via-orange-500/10 to-transparent",
    orbC: "from-indigo-500/24 to-transparent",
  },
  safe: {
    orbA: "from-emerald-500/24 via-teal-500/10 to-transparent",
    orbB: "from-cyan-600/18 via-emerald-700/10 to-transparent",
    orbC: "from-teal-400/14 to-transparent",
  },
  hostile: {
    orbA: "from-rose-600/26 via-red-600/12 to-transparent",
    orbB: "from-amber-600/18 via-rose-700/10 to-transparent",
    orbC: "from-pink-600/16 to-transparent",
  },
  cache: {
    orbA: "from-cyan-400/32 via-sky-400/15 to-transparent",
    orbB: "from-emerald-400/20 via-cyan-500/10 to-transparent",
    orbC: "from-cyan-300/20 to-transparent",
  },
};

export function AmbientAurora({ mood }: { mood: SystemMood }) {
  const palette = MOOD_PALETTES[mood];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#05070C]"
    >
      <div className="absolute inset-0 bg-neural-grid opacity-45" />
      <div
        className={`absolute -top-44 -left-32 h-[540px] w-[540px] rounded-full bg-gradient-radial ${palette.orbA} blur-3xl transition-all duration-1000 animate-aurora`}
        style={{ backgroundImage: "radial-gradient(circle, var(--tw-gradient-stops))" }}
      />
      <div
        className={`absolute top-1/3 -right-40 h-[580px] w-[580px] rounded-full ${palette.orbB} blur-3xl transition-all duration-1000 animate-aurora`}
        style={{
          animationDelay: "-5s",
          backgroundImage: "radial-gradient(circle, var(--tw-gradient-stops))",
        }}
      />
      <div
        className={`absolute -bottom-48 left-1/3 h-[480px] w-[480px] rounded-full ${palette.orbC} blur-3xl transition-all duration-1000`}
        style={{ backgroundImage: "radial-gradient(circle, var(--tw-gradient-stops))" }}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#05070C]/30 to-[#05070C]" />
    </div>
  );
}