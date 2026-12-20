import { NextResponse } from "next/server";
import {
  canSpendLlmBudgetPersistent,
  checkRateLimitPersistent,
  computeActualGeminiCostUsd,
  estimateIntakeCostUsd,
  getClientIp,
  getDailyBudgetLimitUsd,
  INTAKE_RATE_LIMIT_MAX,
  MAX_INTAKE_CHARS,
  recordLlmSpendPersistent,
} from "@/lib/abuse-protection";
import {
  GEMINI_INTAKE_RESPONSE_SCHEMA,
  INTAKE_SYSTEM_PROMPT,
  parseAndValidateIntakeText,
} from "@/lib/intake-prompt";
import type { IntakeApiResponse, IntakeFallbackResponse } from "@/lib/types";

const GEMINI_TIMEOUT_MS = 12000;
const MAX_OUTPUT_TOKENS = 1200;

function fallback(
  reason: IntakeFallbackResponse["reason"],
  message: string,
  status = 200,
  debugDetail?: string
) {
  const body: IntakeFallbackResponse = {
    ok: false,
    fallbackToManual: true,
    reason,
    message,
    ...(process.env.NODE_ENV !== "production" && debugDetail
      ? { debugDetail }
      : {}),
  };
  return NextResponse.json(body, { status });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return fallback("invalid_input", "Request body must be valid JSON.", 400);
  }

  const description =
    payload &&
    typeof payload === "object" &&
    typeof (payload as Record<string, unknown>).description === "string"
      ? (payload as Record<string, unknown>).description as string
      : "";

  const trimmed = description.trim();
  if (trimmed.length < 10) {
    return fallback(
      "invalid_input",
      "Please enter at least 10 characters describing your workload, or fill in the manual form below.",
      400
    );
  }

  if (trimmed.length > MAX_INTAKE_CHARS) {
    return fallback(
      "invalid_input",
      `Description exceeds the ${MAX_INTAKE_CHARS}-character limit. Shorten it or use the manual form below.`,
      400
    );
  }

  const ip = getClientIp(request.headers);
  const rate = await checkRateLimitPersistent(`intake:${ip}`, INTAKE_RATE_LIMIT_MAX);
  if (!rate.allowed) {
    return fallback(
      "rate_limited",
      `Rate limit reached (${INTAKE_RATE_LIMIT_MAX} AI extractions/hour). You can continue immediately using the manual form below.`,
      429
    );
  }

  const estimatedCost = estimateIntakeCostUsd(trimmed.length, MAX_OUTPUT_TOKENS);
  const budget = await canSpendLlmBudgetPersistent(estimatedCost);
  if (!budget.allowed) {
    return fallback(
      "daily_cap_reached",
      "Daily AI intake budget cap reached to keep this tool free. Please enter your workload directly in the manual form below.",
      200
    );
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || process.env.AI_INTAKE_ENABLED === "false") {
    return fallback(
      "llm_unavailable",
      "Plain-English AI parser is currently turned off. Please enter or adjust your workload in the manual form below."
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const requestBody = JSON.stringify({
    systemInstruction: {
      parts: [{ text: INTAKE_SYSTEM_PROMPT }],
    },
    contents: [
      {
        role: "user",
        parts: [{ text: trimmed }],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      responseMimeType: "application/json",
      responseSchema: GEMINI_INTAKE_RESPONSE_SCHEMA,
      thinkingConfig: {
        thinkingBudget: 0,
      },
    },
  });

  const studioEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent`;
  const vertexExpressEndpoint = `https://aiplatform.googleapis.com/v1/publishers/google/models/${encodeURIComponent(
    model
  )}:generateContent`;

  // Try Gemini Developer API first; fall back to Vertex Express only if explicitly configured or on auth failure for AQ.* keys.
  const endpoints =
    process.env.GEMINI_ENDPOINT_MODE === "vertex"
      ? [vertexExpressEndpoint]
      : [studioEndpoint];

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    let geminiRes: Response | null = null;
    let lastErrSummary = "";
    for (const endpoint of endpoints) {
      const attempt = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: requestBody,
      });

      if (attempt.ok) {
        geminiRes = attempt;
        break;
      }

      const errText = await attempt.text().catch(() => "");
      lastErrSummary = `${attempt.status}: ${errText.slice(0, 300)}`;
      console.error(
        `[intake] Gemini endpoint failed (${attempt.status}) ${endpoint} model=${model}:`,
        errText.slice(0, 500)
      );
      geminiRes = attempt;
    }

    if (!geminiRes || !geminiRes.ok) {
      await recordLlmSpendPersistent(estimatedCost * 0.25);
      return fallback(
        "llm_unavailable",
        "The AI parser had a temporary issue. Switched to the manual workload form so you can continue.",
        200,
        lastErrSummary
      );
    }

    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      usageMetadata?: {
        promptTokenCount?: number;
        candidatesTokenCount?: number;
      };
    };

    const promptTokens = geminiJson.usageMetadata?.promptTokenCount ?? 1100;
    const outputTokens = geminiJson.usageMetadata?.candidatesTokenCount ?? 500;
    const newTotalSpend = await recordLlmSpendPersistent(
      computeActualGeminiCostUsd(promptTokens, outputTokens)
    );

    const rawText =
      geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const validated = parseAndValidateIntakeText(rawText);

    if (!validated.ok) {
      return fallback(
        "schema_error",
        "AI extraction did not match the workload schema. Please fill in the manual form below."
      );
    }

    const remainingDailyBudgetUsd = Math.max(
      0,
      Number((getDailyBudgetLimitUsd() - newTotalSpend).toFixed(4))
    );

    const response: IntakeApiResponse = {
      ok: true,
      lines: validated.data.lines,
      summary: validated.data.summary,
      remainingDailyBudgetUsd,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    await recordLlmSpendPersistent(estimatedCost * 0.25);
    const isTimeout =
      error instanceof Error && error.name === "AbortError";
    return fallback(
      isTimeout ? "timeout" : "llm_unavailable",
      isTimeout
        ? "AI parsing timed out. Please use the manual workload form below."
        : "Unable to reach the AI parser right now. Please use the manual workload form below."
    );
  } finally {
    clearTimeout(timeout);
  }
}
