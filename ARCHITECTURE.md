# Architecture — TokenCut by Meterline

## System Diagram

```mermaid
flowchart TD
    U[Visitor Browser] -->|1. Plain-English workload| API_IN[POST /api/intake]
    API_IN -->|Rate limit + <= $5/day cap| GUARD[Abuse & Spend Guard]
    GUARD -->|Allowed| GEM[Google Gemini 2.5 Flash REST API]
    GUARD -->|Blocked / Off / Cap Hit| FALLBACK[Manual Form Fallback]
    GEM -->|JSON + usageMetadata| VAL[Schema Validator src/lib/validation.ts]
    VAL -->|Valid| REVIEW[Review & Edit Form w/ Inferred Badges]
    VAL -->|Invalid / Timeout| FALLBACK
    U -->|2. Manual Edit or Direct Entry| REVIEW
    REVIEW -->|3. Deterministic Run| ENGINE[Deterministic Cost Engine src/lib/cost-engine.ts]
    ENGINE --> RESULTS[Results Page: Headline, Chart, Top 3 Options, Meterline CTA]
    RESULTS -->|4. Save Report / Email| API_LEAD[POST /api/leads]
    API_LEAD -->|Rate limit + Validation| DB[(Neon Postgres)]
    API_LEAD -->|Send Link| EMAIL[Resend Transactional Email]
    U -->|5. Share Public Link| SHARE[GET /r/id - Stripped PII]
    SHARE -->|Dynamic OG Tags| OG[GET /api/og/id - PNG Savings Card]
```

## Data Flow: Plain-English Input to Final Report

1. **Intake & Guardrails**: Visitor submits up to 1,500 characters to `POST /api/intake` (or skips directly to the manual multi-line form, which persists in `localStorage`).
2. **Bounded AI Extraction**: `src/app/api/intake/route.ts` enforces per-IP rate limiting (`12 req/hr`), checks the daily spend cap (`<= $5/day`), and calls `gemini-2.5-flash` with `responseMimeType: "application/json"`, `responseSchema`, `temperature: 0.1`, and an `8.5s` `AbortController` timeout.
3. **Validation & Review Gate**: `parseAndValidateIntakeText()` strips any stray fences and validates against `validateIntakePayload()`. Any error or timeout returns `fallbackToManual: true` so the visitor lands smoothly on the manual form. Valid extractions populate the editable workload review step with explicit **"Inferred"** badges before any cost math runs.
4. **Deterministic Cost Engine (Zero AI)**: `analyzeWorkload()` computes costs in strict non-double-counting order:
   1. **Baseline**: Current model at published list rates (`PRICING_SOURCES.md`).
   2. **Model Downgrade**: Cheapest catalog model meeting the line's `taskType` + `qualityRequirement` (`MODEL_TIERS.md`).
   3. **Prompt Caching**: Applied *strictly* to the recommended post-downgrade model when `repeatedPrefixTokens >= cacheMinTokens` (assuming 95% steady-state cache hit / 5% TTL write).
   4. **Batch Pricing**: Applied to `batchShare` on the post-caching cost (respecting stacking rules—e.g. Anthropic stacks; Together AI does not).
   5. **Confidence Routing**: Applied only when the recommended model is not already `smallest`-tier, routing a task-specific conservative easy share (`15%–45%`) to a `capable` smallest model and calculating the incremental delta off post-batch cost.
   6. **Meterline Committed Capacity**: Flat 20% discount applied on top of `optimisedMonthlyCost`.
   This guarantees the exact conservation invariant:
   `currentMonthlyCost - (downgrade + caching + batch + routing) === optimisedMonthlyCost`.
5. **Lead Capture & Shareable Report**: After viewing results, the user may submit their email (plus optional company, role, and spend band) to `POST /api/leads`. The server validates inputs, persists the report in Postgres, emails the report URL via Resend, and exposes `/r/[id]` (with PII stripped) plus a dynamic OG image card (`/api/og/[id]`).

## Stack Justification

- **Next.js App Router + TypeScript**: Single deployable unit for interactive React client forms, SSR public share pages (`/r/[id]`), API routes (`/api/intake`, `/api/leads`), and dynamic Open Graph image rendering (`next/og`). Strict TypeScript prevents pricing/enum drift between frontend, validation, and engine.
- **Tailwind CSS + Lightweight Inline SVG**: Keeps client JavaScript minimal and eliminates heavy charting libraries, supporting Lighthouse mobile Performance `>= 85` and Accessibility `>= 90`.
- **Zero-dependency Runtime Validation + Node Test Runner**: Avoids supply-chain/bundle bloat while giving fast (`< 200ms`) deterministic verification in GitHub Actions.
- **Neon Postgres + Resend**: Serverless HTTP-compatible Postgres free tier paired with Resend's simple REST API for transactional report links.

## Bounding LLM Cost and Latency

- **Input Cap**: Hard limit of `1,500` characters (`~375` user tokens + `~900` system/schema tokens).
- **Output Cap**: `maxOutputTokens: 1200` with concise JSON schema.
- **Spend Cap (`<= $5/day`)**: `src/lib/abuse-protection.ts` clamps `DAILY_LLM_BUDGET_USD` at `<= $5.00` (default `$4.50`), estimates worst-case cost pre-flight, records actual `usageMetadata` token spend post-flight using conservative upper-bound pricing, and switches cleanly to manual-form fallback if hit.
- **IP Rate Limiting**: Sliding-window `12` intake calls/hour per IP and `6` lead submissions/hour per IP.
- **Latency Bound**: `8,500 ms` hard `AbortController` timeout on Gemini requests, automatically falling back to the manual form on timeout.

## Scaling to 10,000 Reports per Day

At 10,000 reports/day (~0.12 req/s average, ~1–2 req/s peak):
1. **Distributed Rate Limit & Spend State**: Move in-memory rate-limit/budget counters to **Upstash Redis** (`INCRBYFLOAT` + `EXPIRE`) so state is shared accurately across serverless instances.
2. **Database & Caching**: Add indexed `reports(id)` lookups in Neon Postgres with `Cache-Control: public, s-maxage=86400` on immutable `/r/[id]` pages and `/api/og/[id]` PNG responses so viral HN/X shares serve from CDN edge without hitting Postgres.
3. **Async Email Queue**: Offload Resend email delivery to a lightweight queue (e.g., Upstash QStash / background job) so `POST /api/leads` responds in `< 80ms` regardless of email provider latency.
4. **LLM Cost at 10k/day**: Using `gemini-2.5-flash`, 10,000 extractions/day (~2,000 total tokens each) would cost ~$5–$10/day; we would add an input-hash cache in Redis (deduplicating identical example/demo prompts) and raise the server budget guard accordingly with provider billing alerts.
