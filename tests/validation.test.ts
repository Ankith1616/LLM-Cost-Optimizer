import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateIntakePayload,
  validateLeadCapture,
} from "../src/lib/validation";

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

  it("rejects malformed or empty LLM JSON payloads so manual fallback triggers", () => {
    const emptyLines = validateIntakePayload({ lines: [] });
    const nonObject = validateIntakePayload("not json");
    const badTask = validateIntakePayload({
      lines: [
        {
          line: {
            label: "Unknown task",
            provider: "google",
            modelId: "gemini-4-hydrogen",
            requestsPerMonth: 5000,
            avgInputTokens: 1000,
            avgOutputTokens: 200,
            taskType: "image_generation",
            qualityRequirement: "good_enough",
            repeatedPrefixShare: 0,
            batchShare: 0,
          },
        },
      ],
    });

    assert.equal(emptyLines.ok, false);
    assert.equal(nonObject.ok, false);
    assert.equal(badTask.ok, false);
  });

  it("validates lead capture payloads and rejects malformed emails", () => {
    const valid = validateLeadCapture({
      email: "  CTO@Example.io ",
      companyName: "Acme AI",
      role: "Head of Engineering",
      spendBand: "2k_to_10k",
      workload: [
        {
          id: "w-1",
          label: "Doc extraction",
          provider: "anthropic",
          modelId: "claude-opus-5-5",
          requestsPerMonth: 50_000,
          avgInputTokens: 2_000,
          avgOutputTokens: 300,
          taskType: "classification_extraction",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.4,
          batchShare: 0.5,
        },
      ],
    });

    assert.equal(valid.ok, true);
    if (valid.ok) {
      assert.equal(valid.data.email, "cto@example.io");
    }

    const invalid = validateLeadCapture({
      email: "not-an-email",
      workload: [],
    });
    assert.equal(invalid.ok, false);
  });
});
