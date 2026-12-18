import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseAndValidateIntakeText } from "../src/lib/intake-prompt";
import {
  canSpendLlmBudget,
  checkRateLimit,
  HARD_MAX_DAILY_LLM_USD,
  recordLlmSpendUsd,
  resetAbuseStateForTests,
} from "../src/lib/abuse-protection";

describe("Intake prompt parsing & abuse protection", () => {
  it("strips accidental markdown code fences before schema validation", () => {
    const fenced = `\`\`\`json
    {
      "summary": "Support bot extracted",
      "lines": [
        {
          "line": {
            "id": "line-1",
            "label": "Support bot",
            "provider": "openai",
            "modelId": "gpt-6.3-astra",
            "requestsPerMonth": 40000,
            "avgInputTokens": 2200,
            "avgOutputTokens": 350,
            "taskType": "chat",
            "qualityRequirement": "good_enough",
            "repeatedPrefixShare": 0.45,
            "batchShare": 0
          },
          "inferred": { "avgInputTokens": true }
        }
      ]
    }
    \`\`\``;

    const result = parseAndValidateIntakeText(fenced);
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.data.lines[0].line.requestsPerMonth, 40000);
    }
  });

  it("enforces the hard <= $5/day LLM spend cap", () => {
    resetAbuseStateForTests();
    const dateKey = "2026-12-18";

    recordLlmSpendUsd(HARD_MAX_DAILY_LLM_USD - 0.01, dateKey);
    const blocked = canSpendLlmBudget(0.6, dateKey);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.limitUsd <= HARD_MAX_DAILY_LLM_USD);
  });

  it("blocks requests once per-IP hourly rate limit is exceeded", () => {
    resetAbuseStateForTests();
    const key = "intake:203.0.113.42";
    const now = 1_700_000_000_000;

    assert.equal(checkRateLimit(key, 2, now).allowed, true);
    assert.equal(checkRateLimit(key, 2, now + 1000).allowed, true);
    const third = checkRateLimit(key, 2, now + 2000);
    assert.equal(third.allowed, false);
    assert.ok(third.retryAfterSeconds > 0);
  });
});
