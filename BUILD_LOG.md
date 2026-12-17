# Build Log — TokenCut by Meterline

## Day 1 — 2026-12-17
**Hours worked:** 3.5
**Shipped today:**
- Scaffolded the Next.js 16 + TypeScript + Tailwind CSS repository and configured GitHub Actions CI (`.github/workflows/ci.yml`) for lint, type-check, and tests.
- Researched live December 2026 pricing, prompt caching multipliers, and batch API rules across 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Together AI Llama) and documented every URL in `PRICING_SOURCES.md`.
- Mapped per-task capability tiers across all 6 task types in `MODEL_TIERS.md` and implemented `src/lib/types.ts`, `src/lib/catalog.ts`, and `src/lib/validation.ts` (zero-dependency runtime schema validator).
- Added starter validation tests and verified `npm test`, `npm run lint`, and `npx tsc --noEmit`.
**Learned:**
- DeepSeek's V4 API consolidated to two models (`deepseek-v4-pro` and `deepseek-flash`) with a 50% off-peak UTC discount instead of a separate Batch API endpoint.
- Together AI's serverless prompt caching is best-effort rather than SLA-backed, so treating it conservatively (`null`) avoids overpromising savings.
- Using Node 22's built-in `--experimental-strip-types --test` runner keeps test execution fast with zero extra build overhead.
**Stuck on:**
- `tsc --noEmit` initially scanned a parent directory's `node_modules/@types`; fixed cleanly by pinning `"typeRoots": ["./node_modules/@types"]` in `tsconfig.json`.
**Tomorrow:**
- Build the deterministic cost engine (`src/lib/cost-engine.ts`) with strict non-double-counting lever ordering, write 8+ automated tests (`TESTS.md`), implement the Gemini-powered `/api/intake` endpoint with daily spend cap + IP rate limiting (`PROMPTS.md`), and conduct Customer Conversations #1–#2.
