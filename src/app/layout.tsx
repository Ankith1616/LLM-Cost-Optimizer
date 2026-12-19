import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TokenCut by Meterline — Free LLM API Cost Optimizer",
  description:
    "Audit your LLM API spend across 6 providers in seconds. See deterministic savings from model downgrades, prompt caching, batch pricing, and routing.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        {children}
      </body>
    </html>
  );
}
