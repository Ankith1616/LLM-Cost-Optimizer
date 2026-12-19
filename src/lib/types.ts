export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type ModelTier = "flagship" | "mid" | "smallest";

export type TaskType =
  | "chat"
  | "classification_extraction"
  | "summarisation"
  | "code_generation"
  | "rag_qa"
  | "agentic_multistep";

export type QualityRequirement =
  | "must_stay_frontier"
  | "good_enough"
  | "cheapest_that_works";

/**
 * Capability tier for a model on a specific task type.
 * Ordered from highest capability (4) to economy (1).
 */
export type CapabilityTier = "frontier" | "strong" | "capable" | "economy";

export interface ModelSpec {
  id: string;
  provider: ProviderId;
  providerName: string;
  name: string;
  tier: ModelTier;
  /** USD per 1M input tokens */
  inputPer1M: number;
  /** USD per 1M output tokens */
  outputPer1M: number;
  /** USD per 1M tokens for cache write, or null if free/automatic/unsupported */
  cacheWritePer1M: number | null;
  /** USD per 1M tokens for cache read, or null if prompt caching is unsupported */
  cacheReadPer1M: number | null;
  /** Minimum prefix tokens needed for cache hit */
  cacheMinTokens: number;
  /** Whether the provider supports a 24h async batch or off-peak discount */
  supportsBatch: boolean;
  /** Fractional discount for batch (e.g. 0.50 = 50% off) */
  batchDiscount: number;
  /** Whether batch pricing can stack with prompt caching on this provider */
  batchStacksWithCache: boolean;
  contextWindow: number;
  taskCapability: Record<TaskType, CapabilityTier>;
  sourceUrl: string;
}

export interface WorkloadLineInput {
  id: string;
  label: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Fraction of input tokens that are a repeated prefix (0..1) */
  repeatedPrefixShare: number;
  /** Fraction of requests that can wait up to 24 hours (0..1) */
  batchShare: number;
}

export type InferredFields = Partial<Record<keyof WorkloadLineInput, boolean>>;

export interface ExtractedWorkloadLine {
  line: WorkloadLineInput;
  inferred: InferredFields;
  note?: string;
}

export interface IntakeApiResponse {
  ok: true;
  lines: ExtractedWorkloadLine[];
  summary: string;
  remainingDailyBudgetUsd: number;
}

export interface IntakeFallbackResponse {
  ok: false;
  fallbackToManual: true;
  reason: "rate_limited" | "daily_cap_reached" | "invalid_input" | "llm_unavailable" | "timeout" | "schema_error";
  message: string;
  debugDetail?: string;
}

export interface ModelOptionSummary {
  model: ModelSpec;
  monthlyCost: number;
  monthlySavingsVsCurrent: number;
  capabilityTier: CapabilityTier;
  tradeOff: string;
}

export interface LeverBreakdown {
  downgradeSavings: number;
  cachingSavings: number;
  batchSavings: number;
  routingSavings: number;
  committedCapacitySavings: number;
}

export interface LineCostResult {
  lineId: string;
  label: string;
  currentModel: ModelSpec;
  recommendedModel: ModelSpec;
  currentMonthlyCost: number;
  /** Cost after deterministic optimization levers (before Meterline 20% discount) */
  optimisedMonthlyCost: number;
  /** Cost if Meterline flat 20% committed capacity discount is applied on top */
  withMeterlineMonthlyCost: number;
  monthlySavings: number;
  annualSavings: number;
  meterlineAdditionalSavings: number;
  levers: LeverBreakdown;
  recommendationType: "downgrade" | "keep_and_optimize" | "already_efficient";
  reason: string;
  routingAssumedSplit: number;
  topThreeOptions: ModelOptionSummary[];
}

export interface WorkloadCostSummary {
  lines: LineCostResult[];
  totalCurrentMonthlyCost: number;
  totalOptimisedMonthlyCost: number;
  totalWithMeterlineMonthlyCost: number;
  totalMonthlySavings: number;
  totalAnnualSavings: number;
  totalMeterlineAdditionalSavings: number;
  aggregateLevers: LeverBreakdown;
  savingsBand: "high" | "standard" | "minimal";
}

export type SpendBand =
  | "under_500"
  | "500_to_2k"
  | "2k_to_10k"
  | "10k_to_50k"
  | "over_50k";

export interface LeadCaptureInput {
  email: string;
  companyName?: string;
  role?: string;
  spendBand?: SpendBand;
  alertOnly?: boolean;
  workload: WorkloadLineInput[];
}
