import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HireFlow AI — Agentic Recruitment & Talent Intelligence",
  description: "AI-powered recruitment automation with LangGraph, LangChain RAG, Qdrant, FastAPI & Next.js",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
