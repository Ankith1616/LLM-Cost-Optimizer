# Landing Copy — TokenCut by Meterline

## Hero Headline (8 words — limit: 10 words or fewer)
Cut your LLM API bill without sacrificing quality.

## Subheadline (21 words — limit: 25 words or fewer)
Describe your workloads in plain English or fill the form. See model downgrades, caching, batch, and routing savings in seconds.

## Primary CTA Copy
Audit My LLM Spend

## Social Proof Block (Mocked — explicitly labeled as mocked)
> **Note:** All quotes below are mocked illustrative examples and are labeled `(Mocked)` on the live page.

- **Staff Engineer, Series A Support SaaS (Mocked):** "Moving our nightly ticket classifier off a flagship chat model cut our monthly OpenAI bill by 74% in one sprint."
- **CTO, B2B Workflow Startup (Mocked):** "Showing caching vs. downgrade without double-counting made the numbers trustworthy enough for our CFO."
- **Founding ML Engineer, Seed DevTools (Mocked):** "Turns out our RAG pipeline was already lean — TokenCut told us honestly instead of pushing a pointless migration."

## FAQ (5 Questions)

1. **Is my data stored?**
   No data is stored on our servers while you calculate estimates — your form state lives locally in your browser. We only persist your workload breakdown if you explicitly choose to email or save your report, and public share links automatically strip your email and company name.

2. **How accurate is this?**
   Every per-token, cache-read, and batch price comes directly from official provider pricing pages verified in December 2026 (listed in `PRICING_SOURCES.md`). Quality tiers follow public leaderboards, and levers are sequenced strictly so savings are never double-counted.

3. **Do you use AI to calculate my cost savings?**
   No. An LLM is used strictly to parse optional plain-English descriptions into structured form fields that you review first. All cost math and model recommendations run in deterministic TypeScript.

4. **Why doesn't prompt caching apply to every model?**
   Providers enforce minimum prefix lengths (for example 1,024 tokens on OpenAI/Anthropic and 4,096 tokens on Gemini 4). Together AI offers best-effort caching without a guaranteed SLA, so we exclude it conservatively.

5. **What is Meterline's 20% committed capacity discount?**
   Meterline aggregates committed API capacity across teams and routes easy requests automatically. For this auditor, Meterline savings are modeled transparently as a flat 20% discount on top of your optimised spend.
