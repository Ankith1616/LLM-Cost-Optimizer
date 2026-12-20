import { ensureNeonSchema, getDatabaseUrl, neonQuery } from "./neon-sql";

export const MAX_INTAKE_CHARS = 1500;
export const HARD_MAX_DAILY_LLM_USD = 5.0;
export const DEFAULT_DAILY_LLM_USD = 4.5;

export const INTAKE_RATE_LIMIT_MAX = 12;
export const LEAD_RATE_LIMIT_MAX = 6;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour

// Conservative upper-bound token rates for Gemini intake budget accounting
const CONSERVATIVE_INPUT_PER_1M = 1.5;
const CONSERVATIVE_OUTPUT_PER_1M = 7.5;

interface RateEntry {
  timestamps: number[];
}

const ipBuckets = new Map<string, RateEntry>();
const dailySpendByDate = new Map<string, number>();

export function getUtcDateKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getDailyBudgetLimitUsd(): number {
  const configured = Number(process.env.DAILY_LLM_BUDGET_USD);
  if (!Number.isFinite(configured) || configured <= 0) {
    return DEFAULT_DAILY_LLM_USD;
  }
  return Math.min(HARD_MAX_DAILY_LLM_USD, configured);
}

export function getClientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  return realIp || "local-unknown";
}

export function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  nowMs = Date.now()
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const existing = ipBuckets.get(bucketKey) ?? { timestamps: [] };
  const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
  const recent = existing.timestamps.filter((ts) => ts > windowStart);

  if (recent.length >= maxRequests) {
    const oldest = recent[0] ?? nowMs;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - nowMs) / 1000)
    );
    ipBuckets.set(bucketKey, { timestamps: recent });
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  recent.push(nowMs);
  ipBuckets.set(bucketKey, { timestamps: recent });
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

export async function checkRateLimitPersistent(
  bucketKey: string,
  maxRequests: number,
  nowMs = Date.now()
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
  if (!getDatabaseUrl()) {
    return checkRateLimit(bucketKey, maxRequests, nowMs);
  }

  try {
    await ensureNeonSchema();
    const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
    await neonQuery(
      `DELETE FROM tokencut_rate_limits WHERE bucket_key = $1 AND hit_at_ms <= $2`,
      [bucketKey, windowStart]
    );
    const existing = await neonQuery<{ hit_at_ms: string | number }>(
      `SELECT hit_at_ms FROM tokencut_rate_limits
       WHERE bucket_key = $1 AND hit_at_ms > $2
       ORDER BY hit_at_ms ASC`,
      [bucketKey, windowStart]
    );

    if (existing.rows.length >= maxRequests) {
      const oldest = Number(existing.rows[0]?.hit_at_ms ?? nowMs);
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + RATE_LIMIT_WINDOW_MS - nowMs) / 1000)
      );
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    await neonQuery(
      `INSERT INTO tokencut_rate_limits (bucket_key, hit_at_ms) VALUES ($1, $2)`,
      [bucketKey, nowMs]
    );
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - (existing.rows.length + 1)),
      retryAfterSeconds: 0,
    };
  } catch (err) {
    console.error("[abuse] Postgres rate-limit fallback to memory:", err);
    return checkRateLimit(bucketKey, maxRequests, nowMs);
  }
}

export function estimateIntakeCostUsd(
  inputChars: number,
  maxOutputTokens = 1200
): number {
  const estimatedInputTokens = Math.ceil(inputChars / 4) + 900; // prompt + schema overhead
  return (
    (estimatedInputTokens / 1_000_000) * CONSERVATIVE_INPUT_PER_1M +
    (maxOutputTokens / 1_000_000) * CONSERVATIVE_OUTPUT_PER_1M
  );
}

export function computeActualGeminiCostUsd(
  promptTokens: number,
  outputTokens: number
): number {
  return (
    (Math.max(0, promptTokens) / 1_000_000) * CONSERVATIVE_INPUT_PER_1M +
    (Math.max(0, outputTokens) / 1_000_000) * CONSERVATIVE_OUTPUT_PER_1M
  );
}

export function getDailySpendUsd(dateKey = getUtcDateKey()): number {
  return dailySpendByDate.get(dateKey) ?? 0;
}

export function canSpendLlmBudget(
  estimatedCostUsd: number,
  dateKey = getUtcDateKey()
): { allowed: boolean; spentUsd: number; limitUsd: number; remainingUsd: number } {
  const limitUsd = getDailyBudgetLimitUsd();
  const spentUsd = getDailySpendUsd(dateKey);
  const remainingUsd = Math.max(0, limitUsd - spentUsd);
  return {
    allowed: spentUsd + estimatedCostUsd <= limitUsd,
    spentUsd,
    limitUsd,
    remainingUsd,
  };
}

export function recordLlmSpendUsd(
  actualCostUsd: number,
  dateKey = getUtcDateKey()
): number {
  const next = getDailySpendUsd(dateKey) + Math.max(0, actualCostUsd);
  dailySpendByDate.set(dateKey, next);
  return next;
}

export async function canSpendLlmBudgetPersistent(
  estimatedCostUsd: number,
  dateKey = getUtcDateKey()
): Promise<{
  allowed: boolean;
  spentUsd: number;
  limitUsd: number;
  remainingUsd: number;
}> {
  if (!getDatabaseUrl()) {
    return canSpendLlmBudget(estimatedCostUsd, dateKey);
  }

  try {
    await ensureNeonSchema();
    const res = await neonQuery<{ spent_usd: number | string }>(
      `SELECT spent_usd FROM tokencut_daily_spend WHERE utc_date = $1 LIMIT 1`,
      [dateKey]
    );
    const limitUsd = getDailyBudgetLimitUsd();
    const spentUsd = Number(res.rows[0]?.spent_usd ?? 0);
    const remainingUsd = Math.max(0, limitUsd - spentUsd);
    return {
      allowed: spentUsd + estimatedCostUsd <= limitUsd,
      spentUsd,
      limitUsd,
      remainingUsd,
    };
  } catch (err) {
    console.error("[abuse] Postgres daily-spend read fallback:", err);
    return canSpendLlmBudget(estimatedCostUsd, dateKey);
  }
}

export async function recordLlmSpendPersistent(
  actualCostUsd: number,
  dateKey = getUtcDateKey()
): Promise<number> {
  if (!getDatabaseUrl()) {
    return recordLlmSpendUsd(actualCostUsd, dateKey);
  }

  try {
    await ensureNeonSchema();
    const safeCost = Math.max(0, actualCostUsd);
    const res = await neonQuery<{ spent_usd: number | string }>(
      `INSERT INTO tokencut_daily_spend (utc_date, spent_usd)
       VALUES ($1, $2)
       ON CONFLICT (utc_date)
       DO UPDATE SET spent_usd = tokencut_daily_spend.spent_usd + EXCLUDED.spent_usd
       RETURNING spent_usd`,
      [dateKey, safeCost]
    );
    return Number(res.rows[0]?.spent_usd ?? safeCost);
  } catch (err) {
    console.error("[abuse] Postgres daily-spend write fallback:", err);
    return recordLlmSpendUsd(actualCostUsd, dateKey);
  }
}

/** Test-only helper to isolate in-memory rate-limit and spend counters. */
export function resetAbuseStateForTests(): void {
  ipBuckets.clear();
  dailySpendByDate.clear();
}
