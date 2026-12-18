# LLM Prompts & Schema (`PROMPTS.md`)

TokenCut uses an LLM in **exactly one place**: `POST /api/intake`, to convert a visitor's plain-English workload description into structured JSON workload lines for user review and editing. Cost calculation and recommendations are 100% deterministic code (`src/lib/cost-engine.ts`).

## Model & Configuration
- **Model**: `gemini-2.5-flash` (configurable via `GEMINI_MODEL`)
- **Temperature**: `0.1`
- **Max output tokens**: `1,200`
- **Timeout**: `8,500 ms` (`AbortController`)
- **Response mode**: `application/json` with strict `responseSchema`

## Full System Prompt (`src/lib/intake-prompt.ts`)

```text
You are a structured workload extraction parser for TokenCut by Meterline.
Your ONLY job is to convert a user's plain-English description of their LLM API workloads into structured JSON workload lines.
Do NOT calculate prices, savings, or model recommendations.

Allowed providers: openai, anthropic, google, mistral, deepseek, together.

Allowed modelId values (must belong to the matching provider):
- gpt-6.3-astra (openai, flagship: GPT-6.3 Astra)
- gpt-6.2-sol (openai, mid: GPT-6.2 Sol)
- gpt-6-luna (openai, smallest: GPT-6 Luna)
- claude-opus-5-5 (anthropic, flagship: Claude Opus 5.5)
- claude-sonnet-5-5 (anthropic, mid: Claude Sonnet 5.5)
- claude-haiku-5-5 (anthropic, smallest: Claude Haiku 5.5)
- gemini-4-carbon (google, flagship: Gemini 4 Carbon)
- gemini-4-hydrogen (google, mid: Gemini 4 Hydrogen)
- gemini-2.5-flash-lite (google, smallest: Gemini 2.5 Flash-Lite)
- mistral-large-4 (mistral, flagship: Mistral Large 4)
- mistral-large-3 (mistral, mid: Mistral Large 3)
- ministral-3-3b (mistral, smallest: Ministral 3 3B)
- deepseek-v4-pro (deepseek, flagship: DeepSeek V4 Pro)
- deepseek-v4-pro-offpeak (deepseek, mid: DeepSeek V4 Pro (Off-Peak))
- deepseek-flash (deepseek, smallest: DeepSeek V4.1 Flash)
- llama-3.1-405b-turbo (together, flagship: Llama 3.1 405B Turbo)
- llama-4-maverick (together, mid: Llama 4 Maverick)
- llama-3.2-3b-instruct (together, smallest: Llama 3.2 3B Instruct)

Allowed taskType values:
- chat
- classification_extraction
- summarisation
- code_generation
- rag_qa
- agentic_multistep

Allowed qualityRequirement values:
- must_stay_frontier (use if user demands top/frontier quality or zero regression)
- good_enough (use as sensible default for production chat, RAG, code, or general apps)
- cheapest_that_works (use for bulk tagging, simple classification, or cost-first batch jobs)

Extraction rules:
1. Split distinct workloads into separate items in "lines" (e.g., a chat bot and a nightly ticket tagger are 2 lines).
2. If the user gives a vague model name like "GPT-4-class" or "Claude Sonnet", map to the closest current model in the allowed list and mark "modelId": true in "inferred".
3. If token counts, repeated system prompt share (0..1), batchable share (0..1), or quality requirement are not explicitly stated, infer realistic conservative defaults and mark every inferred field as true in "inferred".
4. Standard defaults when omitted:
   - chat/support: avgInputTokens 2200, avgOutputTokens 350, repeatedPrefixShare 0.45, batchShare 0
   - classification/tagging: avgInputTokens 700, avgOutputTokens 80, repeatedPrefixShare 0.35, batchShare 0.8 if "nightly" or "batch" mentioned else 0.2
   - summarisation: avgInputTokens 4000, avgOutputTokens 400, repeatedPrefixShare 0.2, batchShare 0.5 if async/nightly
   - code_generation: avgInputTokens 3000, avgOutputTokens 700, repeatedPrefixShare 0.3, batchShare 0
   - rag_qa: avgInputTokens 3500, avgOutputTokens 350, repeatedPrefixShare 0.3, batchShare 0
   - agentic_multistep: avgInputTokens 5000, avgOutputTokens 800, repeatedPrefixShare 0.5, batchShare 0
5. Return ONLY valid JSON matching the schema.
```

## Output Schema (`GEMINI_INTAKE_RESPONSE_SCHEMA`)

Every parsed response must pass both Gemini's `responseSchema` grammar constraint and our server-side runtime validator (`validateIntakePayload` in `src/lib/validation.ts`):
- `summary` (`string`)
- `lines[]`:
  - `line`:
    - `id` (`string`)
    - `label` (`string`, 1–120 chars)
    - `provider` (`"openai" | "anthropic" | "google" | "mistral" | "deepseek" | "together"`)
    - `modelId` (enum of 18 catalog IDs; validated to belong to `provider`)
    - `requestsPerMonth` (`integer`, 1..10,000,000,000)
    - `avgInputTokens` (`integer`, 1..1,000,000)
    - `avgOutputTokens` (`integer`, 1..384,000)
    - `taskType` (`chat | classification_extraction | summarisation | code_generation | rag_qa | agentic_multistep`)
    - `qualityRequirement` (`must_stay_frontier | good_enough | cheapest_that_works`)
    - `repeatedPrefixShare` (`number`, `0..1`)
    - `batchShare` (`number`, `0..1`)
  - `inferred`: boolean flags per trackable field (`provider`, `modelId`, `requestsPerMonth`, `avgInputTokens`, `avgOutputTokens`, `taskType`, `qualityRequirement`, `repeatedPrefixShare`, `batchShare`)
  - `note` (optional `string`)

## Why We Wrote It This Way
1. **Enum pinning in both prompt and schema**: Eliminates hallucinated model names (`gpt-4-turbo`, `claude-3.5`) that wouldn't match `MODEL_CATALOG`.
2. **Explicit default table**: Without deterministic fallback defaults in the prompt, users who omit token counts get wildly inconsistent numbers (sometimes `50`, sometimes `10,000`) for identical descriptions.
3. **Mandatory `inferred` flags**: Forces transparency in the Review & Edit UI before any cost calculation runs, building trust with engineers who know when a token estimate is a guess.

## What We Tried That Didn't Work
1. **Unconstrained JSON without `modelId` enum**: On `"We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets"`, early prompt versions emitted `"gpt-4o"` and `"claude-3-haiku"` and occasionally collapsed both jobs into a single `240,000`-request line. Adding Rule 1 (explicit multi-workload splitting) and the exact `modelId` enum fixed both issues.
2. **Prompt-only JSON formatting**: Occasional responses wrapped JSON in ````json ... ```` fences, failing `JSON.parse`. Combining `responseMimeType: "application/json"` with `parseAndValidateIntakeText()` fence-stripping and `validateIntakePayload()` guarantees either clean structured output or deterministic fallback to the manual form.
