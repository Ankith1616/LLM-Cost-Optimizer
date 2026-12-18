import { MODEL_CATALOG, TASK_LABELS } from "./catalog";
import type {
  CapabilityTier,
  LeverBreakdown,
  LineCostResult,
  ModelOptionSummary,
  ModelSpec,
  QualityRequirement,
  TaskType,
  WorkloadCostSummary,
  WorkloadLineInput,
} from "./types";

const CAPABILITY_RANK: Record<CapabilityTier, number> = {
  economy: 1,
  capable: 2,
  strong: 3,
  frontier: 4,
};

const REQUIRED_RANK: Record<QualityRequirement, number> = {
  must_stay_frontier: 4,
  good_enough: 3,
  cheapest_that_works: 2,
};

/**
 * Steady-state prompt cache hit ratio assumed for repeated prefixes exceeding
 * the provider's minimum prefix token threshold (95% reads, 5% TTL refreshes).
 */
export const CACHE_HIT_RATE = 0.95;

/**
 * Flat committed-use capacity discount modeled for Meterline per brief.
 */
export const METERLINE_COMMITTED_DISCOUNT = 0.2;

/**
 * Conservative share of "easy" requests eligible for routing to a smallest-tier
 * model without harming tail quality, tuned per task complexity.
 */
export const ROUTING_EASY_SHARE: Record<TaskType, number> = {
  classification_extraction: 0.45,
  chat: 0.35,
  rag_qa: 0.35,
  summarisation: 0.3,
  code_generation: 0.2,
  agentic_multistep: 0.15,
};

export function meetsQualityRequirement(
  model: ModelSpec,
  taskType: TaskType,
  requirement: QualityRequirement
): boolean {
  return CAPABILITY_RANK[model.taskCapability[taskType]] >= REQUIRED_RANK[requirement];
}

export function calculateListMonthlyCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number
): number {
  const mRequests = requestsPerMonth / 1_000_000;
  return mRequests * (avgInputTokens * model.inputPer1M + avgOutputTokens * model.outputPer1M);
}

export function calculateCachingAdjustedCost(
  model: ModelSpec,
  requestsPerMonth: number,
  avgInputTokens: number,
  avgOutputTokens: number,
  repeatedPrefixShare: number
): number {
  const listCost = calculateListMonthlyCost(
    model,
    requestsPerMonth,
    avgInputTokens,
    avgOutputTokens
  );

  if (model.cacheReadPer1M === null || repeatedPrefixShare <= 0) {
    return listCost;
  }

  const repeatedPrefixTokens = avgInputTokens * repeatedPrefixShare;
  if (repeatedPrefixTokens < model.cacheMinTokens) {
    return listCost;
  }

  const uncachedInputTokens = avgInputTokens - repeatedPrefixTokens;
  const writeRate = model.cacheWritePer1M ?? model.inputPer1M;
  const blendedPrefixRate =
    CACHE_HIT_RATE * model.cacheReadPer1M + (1 - CACHE_HIT_RATE) * writeRate;

  const mRequests = requestsPerMonth / 1_000_000;
  const cachedCost =
    mRequests *
    (uncachedInputTokens * model.inputPer1M +
      repeatedPrefixTokens * blendedPrefixRate +
      avgOutputTokens * model.outputPer1M);

  return Math.min(listCost, cachedCost);
}

export function calculateBatchAdjustedCost(
  model: ModelSpec,
  listCost: number,
  cachedCost: number,
  batchShare: number
): number {
  if (!model.supportsBatch || batchShare <= 0 || model.batchDiscount <= 0) {
    return cachedCost;
  }

  if (model.batchStacksWithCache) {
    return cachedCost * (1 - batchShare * model.batchDiscount);
  }

  // Non-stacking providers (e.g., Together AI) apply batch discount to list price
  // only for the batched share, keeping caching on the synchronous remainder.
  const batchedPortion = batchShare * listCost * (1 - model.batchDiscount);
  const syncPortion = (1 - batchShare) * cachedCost;
  return Math.min(cachedCost, batchedPortion + syncPortion);
}

function effectiveOptimizedCostForModel(
  model: ModelSpec,
  line: WorkloadLineInput
): number {
  const listCost = calculateListMonthlyCost(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );
  const cachedCost = calculateCachingAdjustedCost(
    model,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    line.repeatedPrefixShare
  );
  return calculateBatchAdjustedCost(model, listCost, cachedCost, line.batchShare);
}

function selectRouterTargetModel(
  recommendedModel: ModelSpec,
  line: WorkloadLineInput
): ModelSpec | null {
  if (recommendedModel.tier === "smallest") {
    return null;
  }

  const capableSmallModels = MODEL_CATALOG.filter(
    (m) =>
      m.tier === "smallest" &&
      CAPABILITY_RANK[m.taskCapability[line.taskType]] >= CAPABILITY_RANK.capable
  );

  if (capableSmallModels.length === 0) {
    return null;
  }

  const sameProviderSmall = capableSmallModels.find(
    (m) => m.provider === recommendedModel.provider
  );

  const recommendedEffective = effectiveOptimizedCostForModel(recommendedModel, line);

  if (sameProviderSmall) {
    const sameProviderCost = effectiveOptimizedCostForModel(sameProviderSmall, line);
    if (sameProviderCost < recommendedEffective) {
      return sameProviderSmall;
    }
  }

  let cheapestSmall: ModelSpec | null = null;
  let lowestCost = recommendedEffective;

  for (const candidate of capableSmallModels) {
    const candidateCost = effectiveOptimizedCostForModel(candidate, line);
    if (candidateCost < lowestCost) {
      lowestCost = candidateCost;
      cheapestSmall = candidate;
    }
  }

  return cheapestSmall;
}

function buildOptionTradeOff(
  candidate: ModelSpec,
  currentModel: ModelSpec,
  line: WorkloadLineInput
): string {
  if (candidate.id === currentModel.id) {
    return "Your current model; zero migration effort.";
  }
  const sameProvider = candidate.provider === currentModel.provider;
  const tierNote =
    candidate.taskCapability[line.taskType] === "frontier"
      ? "Frontier-grade quality"
      : candidate.taskCapability[line.taskType] === "strong"
      ? "Strong quality with lower cost"
      : "Economy-focused, best for structured prompts";

  return sameProvider
    ? `${tierNote}; drop-in same-provider switch.`
    : `${tierNote}; requires switching SDK/endpoint to ${candidate.providerName}.`;
}

function buildRecommendationReason(
  currentModel: ModelSpec,
  recommendedModel: ModelSpec,
  line: WorkloadLineInput,
  levers: LeverBreakdown,
  routingAssumedSplit: number
): string {
  const parts: string[] = [];

  if (recommendedModel.id !== currentModel.id) {
    parts.push(
      `Switch ${TASK_LABELS[line.taskType].toLowerCase()} from ${currentModel.name} to ${recommendedModel.name} (${recommendedModel.taskCapability[line.taskType]} tier)`
    );
  } else {
    parts.push(`Keep ${currentModel.name}`);
  }

  const activeLevers: string[] = [];
  if (levers.cachingSavings > 0.01) {
    activeLevers.push("prompt caching");
  }
  if (levers.batchSavings > 0.01) {
    activeLevers.push("24h batch pricing");
  }
  if (levers.routingSavings > 0.01) {
    activeLevers.push(
      `routing ${Math.round(routingAssumedSplit * 100)}% of easy requests to a smallest-tier model`
    );
  }

  if (activeLevers.length > 0) {
    parts.push(`and apply ${activeLevers.join(" + ")}`);
  }

  if (parts.length === 1 && recommendedModel.id === currentModel.id) {
    return `${currentModel.name} is already the most cost-effective choice for your quality and latency constraints.`;
  }

  return `${parts.join(" ")}.`;
}

export function analyzeWorkloadLine(line: WorkloadLineInput): LineCostResult {
  const currentModel = MODEL_CATALOG.find((m) => m.id === line.modelId);
  if (!currentModel) {
    throw new Error(`Unknown modelId in cost engine: ${line.modelId}`);
  }

  // Baseline: current model at published list rates
  const currentMonthlyCost = calculateListMonthlyCost(
    currentModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // Eligible models that meet the user's quality requirement for this task type
  const eligibleModels = MODEL_CATALOG.filter((m) =>
    meetsQualityRequirement(m, line.taskType, line.qualityRequirement)
  );

  // Rank eligible models by list cost to select downgrade target without double-counting
  const rankedByListCost = [...eligibleModels].sort((a, b) => {
    const costA = calculateListMonthlyCost(
      a,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens
    );
    const costB = calculateListMonthlyCost(
      b,
      line.requestsPerMonth,
      line.avgInputTokens,
      line.avgOutputTokens
    );
    return costA - costB;
  });

  const cheapestEligible = rankedByListCost[0] ?? currentModel;
  const cheapestEligibleListCost = calculateListMonthlyCost(
    cheapestEligible,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );

  // Step 1: Model Downgrade (only switch if strictly cheaper than current list cost)
  const recommendedModel =
    cheapestEligibleListCost < currentMonthlyCost ? cheapestEligible : currentModel;

  const costAfterDowngrade = calculateListMonthlyCost(
    recommendedModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens
  );
  const downgradeSavings = Math.max(0, currentMonthlyCost - costAfterDowngrade);

  // Step 2: Prompt Caching (applied strictly to recommendedModel, never replaced model)
  const costAfterCaching = calculateCachingAdjustedCost(
    recommendedModel,
    line.requestsPerMonth,
    line.avgInputTokens,
    line.avgOutputTokens,
    line.repeatedPrefixShare
  );
  const cachingSavings = Math.max(0, costAfterDowngrade - costAfterCaching);

  // Step 3: Batch Pricing (applied strictly to post-caching cost)
  const costAfterBatch = calculateBatchAdjustedCost(
    recommendedModel,
    costAfterDowngrade,
    costAfterCaching,
    line.batchShare
  );
  const batchSavings = Math.max(0, costAfterCaching - costAfterBatch);

  // Step 4: Routing (route assumed easy share of remaining traffic to smallest capable model)
  const routerTarget = selectRouterTargetModel(recommendedModel, line);
  const easyShare = ROUTING_EASY_SHARE[line.taskType];
  let costAfterRouting = costAfterBatch;
  let routingSavings = 0;

  if (routerTarget) {
    const routerEffectiveCost = effectiveOptimizedCostForModel(routerTarget, line);
    if (routerEffectiveCost < costAfterBatch) {
      costAfterRouting = (1 - easyShare) * costAfterBatch + easyShare * routerEffectiveCost;
      routingSavings = Math.max(0, costAfterBatch - costAfterRouting);
    }
  }

  const optimisedMonthlyCost = costAfterRouting;
  const monthlySavings = Math.max(0, currentMonthlyCost - optimisedMonthlyCost);
  const annualSavings = monthlySavings * 12;

  // Step 5: Meterline Committed Capacity (flat 20% off on top of workload optimization)
  const committedCapacitySavings = optimisedMonthlyCost * METERLINE_COMMITTED_DISCOUNT;
  const withMeterlineMonthlyCost = optimisedMonthlyCost - committedCapacitySavings;

  const levers: LeverBreakdown = {
    downgradeSavings,
    cachingSavings,
    batchSavings,
    routingSavings,
    committedCapacitySavings,
  };

  // Top 3 model options for comparison (evaluated with the same caching/batch profile)
  const candidateSet = eligibleModels.some((m) => m.id === currentModel.id)
    ? eligibleModels
    : [currentModel, ...eligibleModels];

  const topThreeOptions: ModelOptionSummary[] = candidateSet
    .map((model) => {
      const monthlyCost = effectiveOptimizedCostForModel(model, line);
      return {
        model,
        monthlyCost,
        monthlySavingsVsCurrent: currentMonthlyCost - monthlyCost,
        capabilityTier: model.taskCapability[line.taskType],
        tradeOff: buildOptionTradeOff(model, currentModel, line),
      };
    })
    .sort((a, b) => a.monthlyCost - b.monthlyCost)
    .slice(0, 3);

  const recommendationType =
    recommendedModel.id !== currentModel.id
      ? "downgrade"
      : monthlySavings > 1
      ? "keep_and_optimize"
      : "already_efficient";

  return {
    lineId: line.id,
    label: line.label,
    currentModel,
    recommendedModel,
    currentMonthlyCost,
    optimisedMonthlyCost,
    withMeterlineMonthlyCost,
    monthlySavings,
    annualSavings,
    meterlineAdditionalSavings: committedCapacitySavings,
    levers,
    recommendationType,
    reason: buildRecommendationReason(
      currentModel,
      recommendedModel,
      line,
      levers,
      routerTarget ? easyShare : 0
    ),
    routingAssumedSplit: routerTarget ? easyShare : 0,
    topThreeOptions,
  };
}

export function analyzeWorkload(lines: WorkloadLineInput[]): WorkloadCostSummary {
  const results = lines.map(analyzeWorkloadLine);

  const totalCurrentMonthlyCost = results.reduce(
    (sum, r) => sum + r.currentMonthlyCost,
    0
  );
  const totalOptimisedMonthlyCost = results.reduce(
    (sum, r) => sum + r.optimisedMonthlyCost,
    0
  );
  const totalWithMeterlineMonthlyCost = results.reduce(
    (sum, r) => sum + r.withMeterlineMonthlyCost,
    0
  );
  const totalMonthlySavings = Math.max(
    0,
    totalCurrentMonthlyCost - totalOptimisedMonthlyCost
  );
  const totalAnnualSavings = totalMonthlySavings * 12;
  const totalMeterlineAdditionalSavings = results.reduce(
    (sum, r) => sum + r.meterlineAdditionalSavings,
    0
  );

  const aggregateLevers: LeverBreakdown = {
    downgradeSavings: results.reduce((sum, r) => sum + r.levers.downgradeSavings, 0),
    cachingSavings: results.reduce((sum, r) => sum + r.levers.cachingSavings, 0),
    batchSavings: results.reduce((sum, r) => sum + r.levers.batchSavings, 0),
    routingSavings: results.reduce((sum, r) => sum + r.levers.routingSavings, 0),
    committedCapacitySavings: totalMeterlineAdditionalSavings,
  };

  const savingsBand =
    totalMonthlySavings >= 1000
      ? "high"
      : totalMonthlySavings < 50
      ? "minimal"
      : "standard";

  return {
    lines: results,
    totalCurrentMonthlyCost,
    totalOptimisedMonthlyCost,
    totalWithMeterlineMonthlyCost,
    totalMonthlySavings,
    totalAnnualSavings,
    totalMeterlineAdditionalSavings,
    aggregateLevers,
    savingsBand,
  };
}
