import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  analyzeWorkload,
  analyzeWorkloadLine,
  calculateBatchAdjustedCost,
  calculateCachingAdjustedCost,
  calculateListMonthlyCost,
} from "../src/lib/cost-engine";
import { getModelById } from "../src/lib/catalog";
import type { WorkloadLineInput } from "../src/lib/types";

describe("Deterministic cost engine", () => {
  it("computes exact baseline monthly cost from published per-token rates", () => {
    const astra = getModelById("gpt-6.3-astra");
    assert.ok(astra);

    // 1,000,000 requests * (2,000 in * $8/1M + 500 out * $40/1M) = $16 + $20 = $36
    // Wait: 1,000,000 * 2,000 = 2B input tokens = 2000 * $8 = $16,000
    // 1,000,000 * 500 = 500M output tokens = 500 * $40 = $20,000 -> total $36,000
    const cost = calculateListMonthlyCost(astra, 1_000_000, 2_000, 500);
    assert.equal(cost, 36_000);
  });

  it("respects quality requirements when selecting model downgrade", () => {
    const baseLine: Omit<WorkloadLineInput, "qualityRequirement"> = {
      id: "code-1",
      label: "PR code review",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 50_000,
      avgInputTokens: 3_000,
      avgOutputTokens: 600,
      taskType: "code_generation",
      repeatedPrefixShare: 0,
      batchShare: 0,
    };

    const frontier = analyzeWorkloadLine({
      ...baseLine,
      qualityRequirement: "must_stay_frontier",
    });
    const goodEnough = analyzeWorkloadLine({
      ...baseLine,
      qualityRequirement: "good_enough",
    });
    const cheapest = analyzeWorkloadLine({
      ...baseLine,
      qualityRequirement: "cheapest_that_works",
    });

    assert.equal(frontier.recommendedModel.taskCapability.code_generation, "frontier");
    assert.ok(
      ["frontier", "strong"].includes(
        goodEnough.recommendedModel.taskCapability.code_generation
      )
    );
    // Economy models are blocked for code_generation even under cheapest_that_works
    assert.notEqual(
      cheapest.recommendedModel.taskCapability.code_generation,
      "economy"
    );
    assert.ok(cheapest.recommendedModel.inputPer1M <= frontier.recommendedModel.inputPer1M);
  });

  it("never double-counts levers and satisfies the exact cost conservation identity", () => {
    const result = analyzeWorkloadLine({
      id: "support-1",
      label: "Customer support bot",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 40_000,
      avgInputTokens: 4_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "good_enough",
      repeatedPrefixShare: 0.6,
      batchShare: 0.25,
    });

    const sumOfLevers =
      result.levers.downgradeSavings +
      result.levers.cachingSavings +
      result.levers.batchSavings +
      result.levers.routingSavings;

    // Conservation invariant: current - sum(levers) === optimisedMonthlyCost
    assert.ok(
      Math.abs(result.currentMonthlyCost - sumOfLevers - result.optimisedMonthlyCost) <
        1e-9
    );

    // Caching savings must be computed on the recommended model, NOT the replaced $8/$40 model
    const naiveOriginalCachingSavings =
      result.currentMonthlyCost -
      calculateCachingAdjustedCost(
        result.currentModel,
        40_000,
        4_000,
        500,
        0.6
      );
    assert.ok(result.levers.cachingSavings < naiveOriginalCachingSavings);
    assert.ok(result.optimisedMonthlyCost > 0);
  });

  it("enforces minimum cache prefix thresholds and Together AI non-caching rule", () => {
    const astra = getModelById("gpt-6.3-astra");
    const llamaMaverick = getModelById("llama-4-maverick");
    assert.ok(astra && llamaMaverick);

    // Prefix = 1000 * 0.5 = 500 tokens < 1024 min threshold -> zero caching savings
    const listAstra = calculateListMonthlyCost(astra, 10_000, 1_000, 200);
    const shortPrefixCost = calculateCachingAdjustedCost(
      astra,
      10_000,
      1_000,
      200,
      0.5
    );
    assert.equal(shortPrefixCost, listAstra);

    // Together AI best-effort caching is conservatively excluded (null)
    const listLlama = calculateListMonthlyCost(llamaMaverick, 100_000, 6_000, 300);
    const llamaCached = calculateCachingAdjustedCost(
      llamaMaverick,
      100_000,
      6_000,
      300,
      0.8
    );
    assert.equal(llamaCached, listLlama);
  });

  it("applies batch stacking for Anthropic but prevents stacking on Together AI", () => {
    const claude = getModelById("claude-sonnet-5-5");
    const llama = getModelById("llama-4-maverick");
    assert.ok(claude && llama);

    const claudeList = calculateListMonthlyCost(claude, 100_000, 5_000, 200);
    const claudeCached = calculateCachingAdjustedCost(claude, 100_000, 5_000, 200, 0.8);
    const claudeBatch = calculateBatchAdjustedCost(claude, claudeList, claudeCached, 1.0);
    assert.ok(Math.abs(claudeBatch - claudeCached * 0.5) < 1e-9);

    const llamaList = calculateListMonthlyCost(llama, 100_000, 5_000, 200);
    const llamaBatch = calculateBatchAdjustedCost(llama, llamaList, llamaList, 0.5);
    assert.ok(Math.abs(llamaBatch - llamaList * 0.75) < 1e-9);
  });

  it("skips routing savings when the recommended model is already smallest-tier", () => {
    const result = analyzeWorkloadLine({
      id: "tagger-1",
      label: "Nightly ticket tagger",
      provider: "openai",
      modelId: "gpt-6.3-astra",
      requestsPerMonth: 200_000,
      avgInputTokens: 800,
      avgOutputTokens: 100,
      taskType: "classification_extraction",
      qualityRequirement: "cheapest_that_works",
      repeatedPrefixShare: 0.4,
      batchShare: 1.0,
    });

    assert.equal(result.recommendedModel.tier, "smallest");
    assert.equal(result.levers.routingSavings, 0);
    assert.equal(result.routingAssumedSplit, 0);
  });

  it("classifies high vs minimal savings bands and computes flat 20% Meterline discount", () => {
    const highSummary = analyzeWorkload([
      {
        id: "high-1",
        label: "High volume assistant",
        provider: "openai",
        modelId: "gpt-6.3-astra",
        requestsPerMonth: 200_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 500,
        taskType: "chat",
        qualityRequirement: "good_enough",
        repeatedPrefixShare: 0.5,
        batchShare: 0,
      },
    ]);

    assert.equal(highSummary.savingsBand, "high");
    assert.ok(highSummary.totalMonthlySavings >= 1000);
    assert.ok(
      Math.abs(
        highSummary.totalWithMeterlineMonthlyCost -
          highSummary.totalOptimisedMonthlyCost * 0.8
      ) < 1e-9
    );

    const minimalSummary = analyzeWorkload([
      {
        id: "low-1",
        label: "Already optimal tagger",
        provider: "together",
        modelId: "llama-3.2-3b-instruct",
        requestsPerMonth: 50_000,
        avgInputTokens: 500,
        avgOutputTokens: 50,
        taskType: "classification_extraction",
        qualityRequirement: "cheapest_that_works",
        repeatedPrefixShare: 0,
        batchShare: 0,
      },
    ]);

    assert.equal(minimalSummary.savingsBand, "minimal");
    assert.equal(minimalSummary.lines[0].recommendationType, "already_efficient");
    assert.equal(minimalSummary.totalMonthlySavings, 0);
  });
});
