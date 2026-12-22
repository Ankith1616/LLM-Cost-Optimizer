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

## Day 2 — 2026-12-18
**Hours worked:** 3.5
**Shipped today:**
- Implemented the deterministic cost engine (`src/lib/cost-engine.ts`) enforcing strict non-double-counting lever order: Model Downgrade -> Prompt Caching -> Batch Pricing -> Confidence Routing -> Meterline flat 20% committed capacity.
- Implemented Gemini 2.5 Flash Plain-English intake parser (`src/lib/intake-prompt.ts` + `src/app/api/intake/route.ts`) with strict JSON `responseSchema`, `8.5s` timeout, and graceful manual-form fallback.
- Added abuse protection (`src/lib/abuse-protection.ts`) with 1,500-char input cap, per-IP hourly rate limits, and a hard <= $5.00/day LLM spend cap.
- Expanded automated test suite from 2 to 14 passing tests across `tests/cost-engine.test.ts`, `tests/validation.test.ts`, and `tests/abuse-and-prompt.test.ts`.
- Wrote `PROMPTS.md`, `TESTS.md`, and `ARCHITECTURE.md` (with Mermaid system diagram and 10k/day scaling plan).
**Learned:**
- Explicitly testing the cost conservation invariant (`current - sum(levers) === optimised`) caught edge cases early where naive caching or routing on an already-smallest model would inflate projected savings.
- Putting the exact `modelId` enum inside both the Gemini `responseSchema` and our server-side validator eliminates hallucinated legacy model IDs like `gpt-4o`.
**Stuck on:**
- Needed to verify whether Next.js 16 CI runs cleanly without `.next/` present; confirmed earlier fix (`npx next typegen` in `.github/workflows/ci.yml`) keeps `tsc --noEmit` green on clean runners.
**Tomorrow:**
- Build the full UI flow: landing/intake page (`LANDING_COPY.md`), editable review screen with "Inferred" badges, `localStorage` persistence, and the screenshot-worthy results page with lever chart, top-3 options table, and conditional `>$1,000/mo` vs `<$50/mo` CTAs. Complete Customer Conversations #1–#3.

## Day 3 — 2026-12-19
**Hours worked:** 3.5
**Shipped today:**
- Fixed `/api/intake` latency and auth routing for Gemini Developer API keys (`thinkingBudget: 0`, `12s` timeout, direct `generativelanguage.googleapis.com` call).
- Built the complete interactive UI: landing hero + FAQ + mocked social proof (`src/app/page.tsx`, `LANDING_COPY.md`), plain-English intake with example presets (`src/components/TokenCutApp.tsx`), multi-line review editor with `Inferred` badges and `useSyncExternalStore` localStorage persistence (`src/components/WorkloadEditor.tsx`), and results view with lever chart, Top 3 comparison tables, and `>$1,000/mo` vs `<$50/mo` CTAs (`src/components/ResultsView.tsx`).
- Implemented lead capture & shareable reports (`src/lib/report-store.ts`, `src/lib/email.ts`, `src/app/api/leads/route.ts`), PII-stripped public report pages (`src/app/r/[id]/page.tsx`), and dynamic 1200x630 Open Graph PNG cards via `next/og` (`src/app/api/og/[id]/route.tsx`).
- Added 2 PII-stripping report-store tests in `tests/report-store.test.ts` (16 total passing tests) and updated `TESTS.md`.
**Learned:**
- React 19's `react-hooks/set-state-in-effect` rule forbids hydrating `localStorage` via `useEffect` + `setState`; `useSyncExternalStore` gives clean SSR-safe persistence with zero cascading renders.
- `gemini-2.5-flash` defaults to internal thinking tokens that add ~6–8s latency on JSON extraction; setting `thinkingBudget: 0` cuts intake response times to ~1–2s.
**Stuck on:**
- `next/font/google` failed offline builds inside restricted environments; switching to system sans/mono font stacks fixed offline builds and removed render-blocking font requests.
**Tomorrow:**
- Connect Neon Postgres (`DATABASE_URL`) and Resend (`RESEND_API_KEY`) for live persistence & email delivery, deploy to Vercel, write `GTM.md`, `UNIT_ECONOMICS.md`, and `METRICS.md`, and document the 3 real conversations in `CUSTOMER_CONVERSATIONS.md`.

## Day 4 — 2026-12-20
**Hours worked:** 3.0
**Shipped today:**
- Added a zero-dependency Neon Postgres SQL-over-HTTP client (`src/lib/neon-sql.ts`) with automatic table/index initialization (`tokencut_reports`, `tokencut_leads`, `tokencut_daily_spend`, `tokencut_rate_limits`).
- Upgraded `src/lib/report-store.ts` and `src/lib/abuse-protection.ts` (and wired `/api/intake` + `/api/leads`) so reports, leads, per-IP hourly rate limits, and the hard <= $5.00/day LLM spend cap persist in Neon Postgres whenever `DATABASE_URL` is configured, while falling back cleanly in local/CI environments.
- Wrote the core entrepreneurial strategy deliverables within strict word budgets: `GTM.md` (486 words), `UNIT_ECONOMICS.md` (529 words), and `METRICS.md` (378 words).
**Learned:**
- Neon's proxy accepts `POST https://<host>/sql` with `Neon-Connection-String` over standard `fetch`, keeping the runtime dependency footprint near zero for faster cold starts and smaller serverless bundles.
- Writing unit economics backwards from $1M ARR forces realistic funnel math: at $4,992/yr net Meterline margin per mid-size customer, we need ~3,260 audits/month at a 0.34% end-to-end conversion rate unless we layer in higher-ACV enterprise accounts.
**Stuck on:**
- `DATABASE_URL`, `RESEND_API_KEY`, and live Vercel deployment secrets are not provisioned in `.env.local` yet, and `CUSTOMER_CONVERSATIONS.md` awaits notes from the 3 live developer/founder interviews.
**Tomorrow:**
- Provision Neon + Resend keys, deploy to Vercel, record 3+ screenshots and demo video, run Lighthouse Mobile audit (target Perf >= 85, A11y >= 90, BP >= 90), and finalize `CUSTOMER_CONVERSATIONS.md`, `README.md`, and `RETRO.md`.

## Day 5 — 2026-12-21
**Hours worked:** 2.5
**Shipped today:**
- Linked Neon project `sweet-breeze-61315058` (org `org-dry-art-68503797`), generated `neon.ts` (`@neon/config`), pulled live database credentials into `.env.local`, and verified live schema creation (`tokencut_reports`, `tokencut_leads`, `tokencut_daily_spend`, `tokencut_rate_limits`).
- Wrote `RETRO.md` (all 5 answers verified within 150–400 words each) and `README.md` (Quick Start, env vars, and 5 architectural/product trade-offs in Decisions).
**Learned:**
- Neon CLI skills require Node.js `>= 22.20.0` (local environment is `22.19.0`), while Neon MCP, project linking, and SQL-over-HTTP table initialization work cleanly on `22.19.0`.
**Stuck on:**
- `CUSTOMER_CONVERSATIONS.md` (3 real 10–15 minute interviews with LLM API buyers), live Vercel deployment URL, Lighthouse Mobile scores, screenshots, and demo video link still need to be completed before final submission.
**Tomorrow:**
- Complete the 3 real user conversations and write `CUSTOMER_CONVERSATIONS.md`, deploy live to Vercel with Resend/Neon/Gemini env vars, run Lighthouse Mobile verification, capture screenshots + demo video for `README.md`, and submit before 11:59 PM IST.

## Day 6 — 2026-12-22
**Hours worked:** 3.5
**Shipped today:**
- Upgraded the frontend into a dedicated 3-step workflow (`01 Describe Workload` -> `02 Review & Tune` -> `03 Savings Audit`) with a stacked Before-vs-After comparison bar in `src/components/LeverChart.tsx` and dark launch hero in `src/app/page.tsx`.
- Captured 4 desktop screenshots (`docs/screenshots/01-intake.png` through `04-public-report.png`) using headless Edge CDP and embedded them into `README.md`.
- Applied `next/dynamic` code-splitting for `WorkloadEditor` and `ResultsView` and enabled `experimental.inlineCss` in `next.config.ts`, raising live Lighthouse Mobile scores on `https://llm-cost-optimizer-beige.vercel.app/` from `85 / 100 / 100` to `95 Performance / 100 Accessibility / 100 Best Practices`.
- Documented our 3 personal-network interviews (`Mohanmmad Ibrahim`, `Nandan Kishore`, `Remya Krishna`) in `CUSTOMER_CONVERSATIONS.md` and ignored oversized `Demo-video.mp4` (`252 MB`) in `.gitignore`.
**Learned:**
- Lazy-loading downstream wizard steps (`next/dynamic`) and inlining atomic Tailwind CSS (`inlineCss: true`) cut mobile Total Blocking Time nearly in half (`490 ms` -> `250 ms`).
- GitHub hard-blocks files over 100 MB in Git pushes, so long screen recordings must be hosted via GitHub Releases or video streaming links rather than raw repo commits.
**Stuck on:**
- None; demo video link, 4 screenshots, and live Vercel URL are all wired into `README.md`.
**Tomorrow:**
- Submission complete (Round 1 deadline tonight, 2026-12-22 11:59 PM IST).
