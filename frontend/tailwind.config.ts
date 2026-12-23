import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-space)", "var(--font-devanagari)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
        hindi: ["var(--font-devanagari)", "var(--font-space)", "sans-serif"],
      },
      colors: {
        obsidian: {
          950: "#05070C",
          900: "#090D16",
          850: "#0E1422",
          800: "#141C2F",
        },
      },
      keyframes: {
        auroraShift: {
          "0%, 100%": { transform: "translate(0%, 0%) scale(1)" },
          "33%": { transform: "translate(4%, -3%) scale(1.06)" },
          "66%": { transform: "translate(-3%, 4%) scale(0.96)" },
        },
        scanSweep: {
          "0%": { transform: "translateX(-100%)" },
          "100%": { transform: "translateX(200%)" },
        },
        pulseRing: {
          "0%": { transform: "scale(0.85)", opacity: "0.75" },
          "100%": { transform: "scale(2.1)", opacity: "0" },
        },
      },
      animation: {
        aurora: "auroraShift 14s ease-in-out infinite",
        "scan-sweep": "scanSweep 1.6s cubic-bezier(0.4, 0, 0.2, 1) infinite",
        "pulse-ring": "pulseRing 2s cubic-bezier(0, 0, 0.2, 1) infinite",
      },
    },
  },
  plugins: [],
};

export default config;