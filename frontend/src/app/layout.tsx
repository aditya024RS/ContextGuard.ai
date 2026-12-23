import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono, Noto_Sans_Devanagari } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-space",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
});

const notoDevanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  variable: "--font-devanagari",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "ContextGuard — Obsidian Neural Moderation Studio",
  description:
    "Two-Tier Multilingual Hindi/Hinglish/English Hostility Detection powered by Distilled IndicBERTv2 ONNX INT8 + pgvector RAG + Gemini 3.5 Flash Lite",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} ${notoDevanagari.variable} dark`}
    >
      <body className="min-h-screen bg-[#05070C] text-slate-100 font-sans antialiased selection:bg-cyan-500/30 selection:text-cyan-100 overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}