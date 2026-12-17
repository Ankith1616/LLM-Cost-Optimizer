import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateIntakePayload } from "../src/lib/validation";

describe("LLM intake output schema validation", () => {
  it("accepts valid structured intake lines and preserves inferred flags", () => {
    const result = validateIntakePayload({
      summary: "Parsed support bot and nightly ticket tagger.",
      lines: [
        {
          line: {
            id: "line-1",
            label: "Support bot",
            provider: "openai",
            modelId: "gpt-6.3-astra",
            requestsPerMonth: 40000,
            avgInputTokens: 2500,
            avgOutputTokens: 350,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0.65,
            batchShare: 0,
          },
          inferred: {
            avgInputTokens: true,
            avgOutputTokens: true,
            repeatedPrefixShare: true,
          },
        },
      ],
    });

    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.data.lines.length, 1);
      assert.equal(result.data.lines[0].inferred.avgInputTokens, true);
      assert.equal(result.data.lines[0].line.modelId, "gpt-6.3-astra");
    }
  });

  it("rejects mismatched provider/model pairs and out-of-range shares", () => {
    const result = validateIntakePayload({
      lines: [
        {
          line: {
            label: "Broken line",
            provider: "anthropic",
            modelId: "gpt-6.3-astra",
            requestsPerMonth: 1000,
            avgInputTokens: 500,
            avgOutputTokens: 100,
            taskType: "chat",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 1.5,
            batchShare: 0.2,
          },
          inferred: {},
        },
      ],
    });

    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.errors.some((e) => e.includes("does not belong")));
      assert.ok(result.errors.some((e) => e.includes("repeatedPrefixShare")));
    }
  });
});
