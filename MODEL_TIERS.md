# Model Quality Tiers by Task Type

Every model in `src/lib/catalog.ts` is assigned a per-task capability tier (`frontier`, `strong`, `capable`, or `economy`). The deterministic cost engine uses these tiers to ensure a recommended downgrade never violates the user's quality requirement.

## Quality Requirement Mapping

| User Requirement | Minimum Allowed Capability Tier | Engineering Rationale |
| :--- | :--- | :--- |
| `must_stay_frontier` | `frontier` | Protects accuracy-critical pipelines where even minor reasoning regressions break downstream SLAs. |
| `good_enough` | `strong` | Allows high-value mid-tier and leading open-weight models that match frontier reliability on bounded tasks. |
| `cheapest_that_works` | `capable` (or `economy` for Classification/Extraction & Summarisation only when explicitly safe) | Minimizes cost for high-volume, structured, or tolerance-friendly workloads while blocking `economy` models on `code_generation` and `agentic_multistep`. |

*(In code, `cheapest_that_works` requires at least `capable` across all tasks so tiny 3B models are only suggested on `classification_extraction` where they hold `capable` status.)*

## Per-Task Tier Placements & Sources

### 1. Chat / Customer Support (`chat`)
- **Frontier**: `GPT-6.3 Astra`, `Claude Opus 5.5`, `Claude Sonnet 5.5`, `Gemini 4 Carbon`
  - Source: [Artificial Analysis Intelligence Index](https://artificialanalysis.ai/leaderboards/models) (GPT-6, Claude 5.5, and Gemini 4 families lead multi-turn instruction following and tone consistency).
- **Strong**: `GPT-6.2 Sol`, `Gemini 4 Hydrogen`, `Mistral Large 4`, `Mistral Large 3`, `DeepSeek V4 Pro`, `Llama 3.1 405B Turbo`, `Llama 4 Maverick`
  - Source: [Artificial Analysis Intelligence Index](https://artificialanalysis.ai/leaderboards/models) & [Mistral Docs](https://docs.mistral.ai/).
- **Capable**: `GPT-6 Luna`, `Claude Haiku 5.5`, `Gemini 2.5 Flash-Lite`, `DeepSeek V4.1 Flash`
  - Source: [OpenAI Model Docs](https://platform.openai.com/docs/models) & [Google Gemini Docs](https://ai.google.dev/gemini-api/docs/models).
- **Economy**: `Ministral 3 3B`, `Llama 3.2 3B Instruct`
  - Source: [Together AI Model Catalog](https://www.together.ai/models).

### 2. Classification & Extraction (`classification_extraction`)
- **Frontier**: `GPT-6.3 Astra`, `GPT-6.2 Sol`, `Claude Opus 5.5`, `Claude Sonnet 5.5`, `Gemini 4 Carbon`, `Gemini 4 Hydrogen`, `Mistral Large 4`, `DeepSeek V4 Pro`
  - Source: Structured JSON & schema-adherence evaluations on [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models).
- **Strong**: `Claude Haiku 5.5`, `Gemini 2.5 Flash-Lite`, `Mistral Large 3`, `DeepSeek V4.1 Flash`, `Llama 3.1 405B Turbo`, `Llama 4 Maverick`
  - Source: [Anthropic Haiku Docs](https://docs.claude.com/en/docs/about-claude/models/overview) & [DeepSeek V4 Docs](https://api-docs.deepseek.com/).
- **Capable**: `GPT-6 Luna`, `Ministral 3 3B`, `Llama 3.2 3B Instruct`
  - Source: [Mistral Edge Models](https://mistral.ai/news) — 3B models handle bounded label/entity extraction reliably when schema-constrained.

### 3. Summarisation (`summarisation`)
- **Frontier**: `GPT-6.3 Astra`, `GPT-6.2 Sol`, `Claude Opus 5.5`, `Claude Sonnet 5.5`, `Gemini 4 Carbon`
  - Source: [Artificial Analysis Long-Context & Summarisation](https://artificialanalysis.ai/leaderboards/models).
- **Strong**: `Gemini 4 Hydrogen`, `Mistral Large 4`, `Mistral Large 3`, `DeepSeek V4 Pro`, `Llama 3.1 405B Turbo`, `Llama 4 Maverick`
  - Source: [Gemini 1M Context Docs](https://ai.google.dev/gemini-api/docs/long-context) & [Together AI Llama 4](https://www.together.ai/models).
- **Capable**: `GPT-6 Luna`, `Claude Haiku 5.5`, `Gemini 2.5 Flash-Lite`, `DeepSeek V4.1 Flash`
- **Economy**: `Ministral 3 3B`, `Llama 3.2 3B Instruct`

### 4. Code Generation (`code_generation`)
- **Frontier**: `GPT-6.3 Astra`, `Claude Opus 5.5`, `Claude Sonnet 5.5`, `Gemini 4 Carbon`, `DeepSeek V4 Pro`
  - Source: [Artificial Analysis Coding Index](https://artificialanalysis.ai/leaderboards/models) & [SWE-bench Verified](https://www.swebench.com/).
- **Strong**: `GPT-6.2 Sol`, `Gemini 4 Hydrogen`, `Mistral Large 4`, `Llama 3.1 405B Turbo`
- **Capable**: `Mistral Large 3`, `DeepSeek V4.1 Flash`, `Llama 4 Maverick`
- **Economy**: `GPT-6 Luna`, `Claude Haiku 5.5`, `Gemini 2.5 Flash-Lite`, `Ministral 3 3B`, `Llama 3.2 3B Instruct`

### 5. RAG / Q&A (`rag_qa`)
- **Frontier**: `GPT-6.3 Astra`, `GPT-6.2 Sol`, `Claude Opus 5.5`, `Gemini 4 Carbon`, `Gemini 4 Hydrogen`
  - Source: Faithfulness / hallucination grounding benchmarks on [Google Gemini Docs](https://ai.google.dev/gemini-api/docs/models) & [OpenAI Docs](https://platform.openai.com/docs/models).
- **Strong**: `Claude Sonnet 5.5`, `Mistral Large 4`, `Mistral Large 3`, `DeepSeek V4 Pro`, `Llama 3.1 405B Turbo`, `Llama 4 Maverick`
- **Capable**: `GPT-6 Luna`, `Claude Haiku 5.5`, `Gemini 2.5 Flash-Lite`, `DeepSeek V4.1 Flash`
- **Economy**: `Ministral 3 3B`, `Llama 3.2 3B Instruct`

### 6. Agentic / Multi-step (`agentic_multistep`)
- **Frontier**: `GPT-6.3 Astra`, `Claude Opus 5.5`, `Gemini 4 Carbon`
  - Source: Multi-step tool use & agentic reasoning evaluations on [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models).
- **Strong**: `GPT-6.2 Sol`, `Claude Sonnet 5.5`, `Gemini 4 Hydrogen`, `Mistral Large 4`, `DeepSeek V4 Pro`, `Llama 3.1 405B Turbo`
- **Capable**: `Mistral Large 3`, `DeepSeek V4.1 Flash`, `Llama 4 Maverick`
- **Economy**: `GPT-6 Luna`, `Claude Haiku 5.5`, `Gemini 2.5 Flash-Lite`, `Ministral 3 3B`, `Llama 3.2 3B Instruct`

## Where Engineering Judgment Was Applied

1. **DeepSeek V4 Two-Model Consolidation**: As of December 2026, DeepSeek consolidated its API to two active models (`deepseek-v4-pro` and `deepseek-flash`), retiring older mid-tier aliases while introducing a 50% off-peak schedule. Rather than inventing a non-existent mid-tier model, we modeled `DeepSeek V4 Pro (Off-Peak)` as DeepSeek's mid-price tier for deferrable/off-peak workloads and documented the exact UTC window in `PRICING_SOURCES.md`.
2. **Together AI Best-Effort Prompt Caching**: Together AI offers automatic best-effort prefix caching across its serverless fleet without a guaranteed hit-rate SLA. We conservatively set `cacheReadPer1M: null` for Together AI so the optimizer never promises unguaranteed caching savings.
3. **Protecting Code & Agentic Workloads from Economy Models**: Smallest-tier models (`GPT-6 Luna`, `Claude Haiku 5.5`, `Gemini 2.5 Flash-Lite`, `Ministral 3 3B`, `Llama 3.2 3B`) are explicitly marked `economy` for `code_generation` and `agentic_multistep`, ensuring `"cheapest that works"` (`>= capable`) still prevents broken multi-step tool chains or buggy code generation.
4. **Mid-Tier Frontier Parity on Bounded Tasks**: `Claude Sonnet 5.5` (for chat/code/classification/summarisation) and `GPT-6.2 Sol` / `Gemini 4 Hydrogen` (for classification and RAG) are rated `frontier` because published benchmark gaps against their flagship siblings on bounded tasks are negligible relative to a 2x–4x price drop.
