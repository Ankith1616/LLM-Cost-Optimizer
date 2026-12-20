# Product Metrics (`METRICS.md`)

TokenCut is a periodic lead-generation utility that an engineering team runs a few times a year—when their API bill spikes, before a board review, or when a major new model tier launches. Optimizing for Daily Active Users (DAU) would measure the wrong behavior and incentivize nagging notifications over trust.

## North Star Metric
**Weekly Qualified High-Savings Reports Saved (`>=$1,000/month` identified savings with a verified work email)**

**Why this metric:** It captures both sides of the marketplace in one number. A report is only saved if the engineer trusted the deterministic breakdown enough to keep and share it, and the `>=$1,000/month` threshold filters directly for teams with enough LLM spend for Meterline's committed-capacity and routing model to make economic sense.

## 3 Input Metrics That Drive It
1. **Intake-to-Calculation Completion Rate (`%` of visitors who start intake/editing and click Calculate):** Measures whether plain-English extraction, `Inferred` badges, and manual controls feel fast and credible rather than tedious.
2. **Report-to-Email Save Rate Among High-Savings Audits (`%` of `>=$1,000/mo` results where the user saves/emails the report):** Measures whether the results page, lever chart, and Top 3 model trade-offs earn enough confidence for a user to hand over their work email.
3. **Shareable Link Amplification (`new audits started / shared /r/[id] views`):** Measures how often CTOs, staff engineers, and founders drop their PII-stripped `/r/[id]` card into internal Slack channels or X threads and pull peers into running their own audit.

## What I Would Instrument First
Before adding advanced analytics, instrument a **4-event funnel** tied to an anonymous session ID (`intake_submitted` -> `review_calculated` -> `results_viewed` with `savingsBand` -> `lead_saved`, plus `public_report_viewed`). Knowing the exact drop-off between `intake_submitted` and `review_calculated` immediately reveals whether Gemini's extracted defaults or manual fields are causing friction, while splitting `results_viewed` by `savingsBand` shows whether `>=$1k/mo` users convert differently from `<$50/mo` users.

## Number That Would Make Us Change Direction
If after **1,500 completed high-savings (`>=$1k/mo`) calculations** over 30 days:
- **Email save rate stays below `6%`**, or
- **Qualified call-booking rate among saved high-savings leads stays below `1%`**,

we would stop iterating on the web form and pivot distribution into a **CLI / GitHub Action scanner** (`npx tokencut-audit`) that inspects actual OpenAI/Anthropic SDK calls and token logs in a repository—eliminating manual workload estimation friction entirely.
