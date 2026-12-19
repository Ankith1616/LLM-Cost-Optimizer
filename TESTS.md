# Automated Tests (`TESTS.md`)

All automated tests run via Node's built-in test runner (`node --test`) compiled against `tsconfig.test.json`.

## How to Run

```bash
npm test
```

What `npm test` executes:
1. `tsc -p tsconfig.test.json` — compiles `src/lib/**/*.ts` and `tests/**/*.ts` into `.test-dist/` with strict TypeScript checking.
2. `node --test .test-dist/tests/*.test.js` — executes every test suite and fails on any assertion error.

GitHub Actions CI (`.github/workflows/ci.yml`) runs `npx next typegen`, `npm run lint`, `npx tsc --noEmit`, and `npm test` on every push to `main`.

---

## Test Inventory (16 Tests Total)

### 1. `tests/cost-engine.test.ts` (7 tests)
1. **`computes exact baseline monthly cost from published per-token rates`**
   Verifies raw token math against `GPT-6.3 Astra` ($8/1M input, $40/1M output) at 1M requests/month.
2. **`respects quality requirements when selecting model downgrade`**
   Verifies `must_stay_frontier`, `good_enough`, and `cheapest_that_works` filter candidates appropriately and block `economy`-tier models from `code_generation`.
3. **`never double-counts levers and satisfies the exact cost conservation identity`**
   Proves that `currentMonthlyCost - (downgradeSavings + cachingSavings + batchSavings + routingSavings) === optimisedMonthlyCost` and verifies prompt caching savings are calculated on the *recommended* post-downgrade model rather than the replaced flagship model.
4. **`enforces minimum cache prefix thresholds and Together AI non-caching rule`**
   Verifies prefixes below `cacheMinTokens` (e.g. 500 < 1,024) yield `$0` caching savings and Together AI (`cacheReadPer1M: null`) yields `$0` caching savings.
5. **`applies batch stacking for Anthropic but prevents stacking on Together AI`**
   Verifies Anthropic's 50% batch discount stacks with prompt caching while Together AI applies batch pricing to list rate without stacking on caching.
6. **`skips routing savings when the recommended model is already smallest-tier`**
   Proves `routingSavings === 0` when a workload is already downgraded to a `smallest`-tier model (preventing phantom routing savings).
7. **`classifies high vs minimal savings bands and computes flat 20% Meterline discount`**
   Verifies `savingsBand === "high"` (`>=$1,000/mo`), `savingsBand === "minimal"` (`<$50/mo`), `already_efficient` detection, and flat 20% Meterline committed capacity math.

### 2. `tests/validation.test.ts` (4 tests)
8. **`accepts valid structured intake lines and preserves inferred flags`**
   Verifies valid LLM JSON output passes `validateIntakePayload` and retains `inferred` markers.
9. **`rejects mismatched provider/model pairs and out-of-range shares`**
   Verifies cross-provider mismatches (e.g. `provider: "anthropic"` + `modelId: "gpt-6.3-astra"`) and `repeatedPrefixShare > 1` fail validation.
10. **`rejects malformed or empty LLM JSON payloads so manual fallback triggers`**
    Verifies empty `lines`, non-object responses, and unknown `taskType` values fail cleanly so `/api/intake` falls back to the manual form.
11. **`validates lead capture payloads and rejects malformed emails`**
    Verifies `validateLeadCapture` normalizes emails, checks `spendBand`, and rejects invalid email formats.

### 3. `tests/abuse-and-prompt.test.ts` (3 tests)
12. **`strips accidental markdown code fences before schema validation`**
    Verifies `parseAndValidateIntakeText` safely recovers JSON wrapped in triple-backtick fences and rejects invalid JSON.
13. **`enforces the hard <= $5/day LLM spend cap`**
    Verifies `canSpendLlmBudget` blocks further Gemini calls once daily spend approaches `HARD_MAX_DAILY_LLM_USD` ($5.00).
14. **`blocks requests once per-IP hourly rate limit is exceeded`**
    Verifies `checkRateLimit` enforces sliding-window IP throttling and returns `retryAfterSeconds`.

### 4. `tests/report-store.test.ts` (2 tests)
15. **`strips email, companyName, and role from public reports`**
    Verifies `saveReportAndLead` + `getPublicReportById` returns workload volumes and savings while completely excluding PII (`email`, `companyName`, `spendBand`).
16. **`returns null for unknown report IDs`**
    Verifies unknown public report IDs return `null` cleanly so `/r/[id]` renders a 404 page.
