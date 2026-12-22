import { TokenCutApp } from "@/components/TokenCutApp";

const FAQS = [
  {
    q: "Is my data stored?",
    a: "No data is stored on our servers while you calculate estimates — your form state lives locally in your browser. We only persist your workload breakdown if you explicitly choose to email/save your report, and public share links automatically strip your email and company name.",
  },
  {
    q: "How accurate is this?",
    a: "Every per-token, cache-read, and batch price comes directly from official provider pricing pages verified in December 2026 (listed in PRICING_SOURCES.md). Quality tiers follow public leaderboards, and levers are sequenced strictly so savings are never double-counted.",
  },
  {
    q: "Do you use AI to calculate my cost savings?",
    a: "No. An LLM is used strictly to parse optional plain-English descriptions into structured form fields that you review first. All cost math and model recommendations run in deterministic TypeScript.",
  },
  {
    q: "Why doesn't prompt caching apply to every model?",
    a: "Providers enforce minimum prefix lengths (for example 1,024 tokens on OpenAI/Anthropic and 4,096 tokens on Gemini 4). Together AI offers best-effort caching without a guaranteed SLA, so we exclude it conservatively.",
  },
  {
    q: "What is Meterline's 20% committed capacity discount?",
    a: "Meterline aggregates committed API capacity across teams and routes easy requests automatically. For this auditor, Meterline savings are modeled transparently as a flat 20% discount on top of your optimised spend.",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-800 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 font-mono text-sm font-bold text-slate-950">
              TC
            </span>
            <div>
              <span className="text-base font-bold tracking-tight text-white">
                TokenCut
              </span>
              <span className="ml-2 text-xs font-medium text-slate-300">
                by Meterline
              </span>
            </div>
          </div>
          <a
            href="#optimizer"
            className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
          >
            Audit My LLM Spend
          </a>
        </div>
      </header>

      {/* Dark Launch Hero Band */}
      <section className="border-b border-slate-800 bg-gradient-to-b from-slate-950 to-slate-900 text-white">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="max-w-3xl">
            <p className="inline-flex items-center rounded-full border border-emerald-500/40 bg-emerald-950/80 px-3 py-1 text-xs font-semibold text-emerald-300">
              6 providers · 18 current models · Zero login required
            </p>
            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Cut your LLM API bill without sacrificing quality.
            </h1>
            <p className="mt-3 text-base leading-relaxed text-slate-300 sm:text-lg">
              Describe your workloads in plain English or fill the form. See
              model downgrades, caching, batch, and routing savings in seconds.
            </p>
            <div className="mt-6 flex flex-wrap gap-3 text-xs text-slate-300">
              <span className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5">
                Deterministic math (AI kept out of pricing)
              </span>
              <span className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5">
                Zero double-counting across levers
              </span>
              <span className="rounded-lg border border-slate-700 bg-slate-900/80 px-3 py-1.5">
                Shareable PII-stripped /r/[id] cards
              </span>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Interactive 3-Step Optimizer */}
        <TokenCutApp />

        {/* Mocked Social Proof Block (explicitly labeled as mocked) */}
        <section
          aria-labelledby="social-proof-heading"
          className="mt-14 rounded-2xl border border-slate-200 bg-white p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              id="social-proof-heading"
              className="text-sm font-semibold uppercase tracking-wide text-slate-700"
            >
              Example Engineering Audits
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
              Mocked illustrative examples
            </span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
            <blockquote className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800">
              &ldquo;Moving our nightly ticket classifier off a flagship chat
              model cut our monthly OpenAI bill by 74% in one sprint.&rdquo;
              <footer className="mt-2 text-xs font-medium text-slate-600">
                — Staff Engineer, Series A Support SaaS (Mocked)
              </footer>
            </blockquote>
            <blockquote className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800">
              &ldquo;Showing caching vs. downgrade without double-counting made
              the numbers trustworthy enough for our CFO.&rdquo;
              <footer className="mt-2 text-xs font-medium text-slate-600">
                — CTO, B2B Workflow Startup (Mocked)
              </footer>
            </blockquote>
            <blockquote className="rounded-xl bg-slate-50 p-4 text-sm text-slate-800">
              &ldquo;Turns out our RAG pipeline was already lean — TokenCut told
              us honestly instead of pushing a pointless migration.&rdquo;
              <footer className="mt-2 text-xs font-medium text-slate-600">
                — Founding ML Engineer, Seed DevTools (Mocked)
              </footer>
            </blockquote>
          </div>
        </section>

        {/* FAQ */}
        <section aria-labelledby="faq-heading" className="mt-12">
          <h2
            id="faq-heading"
            className="text-xl font-semibold text-slate-900"
          >
            Frequently Asked Questions
          </h2>
          <dl className="mt-4 space-y-4">
            {FAQS.map((item) => (
              <div
                key={item.q}
                className="rounded-xl border border-slate-200 bg-white p-5"
              >
                <dt className="text-sm font-semibold text-slate-900">
                  {item.q}
                </dt>
                <dd className="mt-1.5 text-sm leading-relaxed text-slate-700">
                  {item.a}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-600">
        TokenCut by Meterline · Deterministic LLM cost auditing across OpenAI,
        Anthropic, Google Gemini, Mistral, DeepSeek &amp; Together AI
      </footer>
    </div>
  );
}
