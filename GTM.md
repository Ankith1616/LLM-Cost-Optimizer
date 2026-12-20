# Go-To-Market Plan (`GTM.md`)

## Exact Target User
**VP of Engineering or Head of Platform at a Series A–B B2B SaaS company (15–80 engineers)** that launched one or more AI features—such as customer support copilots, document extraction pipelines, or internal RAG assistants—over the last 12 months and now spends **$5,000–$40,000/month** on LLM APIs. They do not have a dedicated ML infrastructure team, yet own cloud COGS and model vendor relationships.

## The Trigger Moment
Finance or the CEO flags gross-margin erosion ahead of a board meeting after the monthly OpenAI or Anthropic invoice jumps **30%+ month-over-month** as user volume scales. The engineering lead realizes their team hardcoded flagship models (`GPT-6.3` / `Opus`) at launch for every prompt—including simple ticket tagging and JSON extraction—without prompt caching or batch tiers. They open a browser and search: *"reduce OpenAI API bill without hurting quality"*, *"LLM prompt caching savings calculator"*, or *"when to downgrade from frontier model to flash/mini"*.

## Where They Spend Time Online
- **Newsletters & Reads:** *The Pragmatic Engineer*, *Latent Space*, *Pointer.io*, and *TLDR AI*.
- **Communities & Discords:** MLOps Community Slack, Latent Space Discord, Vercel/Next.js Discord, and Rands Leadership Slack.
- **Feeds & Forums:** Hacker News (`Show HN` and AI infrastructure threads), `r/LLMDevs`, and X/Twitter engineering leadership lists following Simon Willison, Swyx, and Hamel Husain.

## First 100 Users in 30 Days ($0 Paid Budget)
1. **Days 1–7 — `Show HN` + Transparent Pricing Teardown:** Launch with a technical post (*"We audited 18 models across 6 providers to find where teams double-count LLM savings"*) linking directly to TokenCut and our open `PRICING_SOURCES.md` + `MODEL_TIERS.md` methodology. Goal: 45–55 initial engineering leads.
2. **Days 8–18 — 25 Personalized Teardown Audits:** Watch X, LinkedIn, and Product Hunt for Series A SaaS teams announcing AI features. Run their described workflow through TokenCut, share a public `/r/[id]` link showing potential annual savings without asking for a call upfront. Goal: 25–30 warm users.
3. **Days 19–30 — Engineering Newsletter & Repo Distribution:** Pitch a data-backed guest blurb to 3 developer newsletters (*Pointer*, *Console.dev*, *TLDR Dev*) summarizing real pricing traps (e.g., Together AI's non-stacking batch/cache rules and minimum prefix floors). Goal: 20–25 users + backlinks.

## One Channel Only Meterline Can Own
**Meterline's Live Routing Telemetry Benchmark:** Because Meterline operates a production routing gateway and committed-capacity pool, only Meterline can publish a monthly *"State of LLM Overpaying"* index based on anonymized aggregate traffic (e.g., *"64% of enterprise classification calls still hit flagship endpoints"*). Each benchmark row includes a 1-click **"Check your stack on TokenCut"** link pre-filled with that industry workload—turning proprietary gateway data into continuous organic demand.

## What Good Week-1 Numbers Look Like
- **350+** unique visitors from `Show HN` and X threads
- **120+** completed workload calculations (`>= 34%` visitor-to-result rate)
- **25+** saved email reports (`>= 20%` result-to-email conversion)
- **6+** qualified high-savings leads (`>=$1,000/month` identified savings)
- **15+** shared `/r/[id]` URLs posted in internal Slack channels or social feeds
