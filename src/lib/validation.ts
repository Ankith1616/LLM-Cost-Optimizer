import { getModelById } from "./catalog";
import type {
  ExtractedWorkloadLine,
  InferredFields,
  LeadCaptureInput,
  ProviderId,
  QualityRequirement,
  SpendBand,
  TaskType,
  WorkloadLineInput,
} from "./types";

const VALID_PROVIDERS = new Set<ProviderId>([
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
]);

const VALID_TASKS = new Set<TaskType>([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
]);

const VALID_QUALITIES = new Set<QualityRequirement>([
  "must_stay_frontier",
  "good_enough",
  "cheapest_that_works",
]);

const VALID_SPEND_BANDS = new Set<SpendBand>([
  "under_500",
  "500_to_2k",
  "2k_to_10k",
  "10k_to_50k",
  "over_50k",
]);

export interface ValidationSuccess<T> {
  ok: true;
  data: T;
}

export interface ValidationFailure {
  ok: false;
  errors: string[];
}

export type ValidationResult<T> = ValidationSuccess<T> | ValidationFailure;

function isFinitePositiveInt(value: unknown, max: number): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 1 &&
    value <= max
  );
}

function isUnitFraction(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

export function validateWorkloadLine(
  raw: unknown,
  index = 0
): ValidationResult<WorkloadLineInput> {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, errors: [`Line ${index + 1}: must be an object`] };
  }

  const obj = raw as Record<string, unknown>;
  const id =
    typeof obj.id === "string" && obj.id.trim().length > 0
      ? obj.id.trim().slice(0, 64)
      : `line-${index + 1}`;
  const label =
    typeof obj.label === "string" && obj.label.trim().length > 0
      ? obj.label.trim().slice(0, 120)
      : "";
  if (!label) {
    errors.push(`Line ${index + 1}: label is required`);
  }

  if (
    typeof obj.provider !== "string" ||
    !VALID_PROVIDERS.has(obj.provider as ProviderId)
  ) {
    errors.push(`Line ${index + 1}: invalid provider`);
  }

  if (typeof obj.modelId !== "string" || !getModelById(obj.modelId)) {
    errors.push(`Line ${index + 1}: unknown modelId`);
  } else if (typeof obj.provider === "string") {
    const model = getModelById(obj.modelId);
    if (model && model.provider !== obj.provider) {
      errors.push(
        `Line ${index + 1}: modelId ${obj.modelId} does not belong to provider ${obj.provider}`
      );
    }
  }

  if (!isFinitePositiveInt(obj.requestsPerMonth, 10_000_000_000)) {
    errors.push(
      `Line ${index + 1}: requestsPerMonth must be between 1 and 10,000,000,000`
    );
  }
  if (!isFinitePositiveInt(obj.avgInputTokens, 1_000_000)) {
    errors.push(
      `Line ${index + 1}: avgInputTokens must be between 1 and 1,000,000`
    );
  }
  if (!isFinitePositiveInt(obj.avgOutputTokens, 384_000)) {
    errors.push(
      `Line ${index + 1}: avgOutputTokens must be between 1 and 384,000`
    );
  }

  if (
    typeof obj.taskType !== "string" ||
    !VALID_TASKS.has(obj.taskType as TaskType)
  ) {
    errors.push(`Line ${index + 1}: invalid taskType`);
  }

  if (
    typeof obj.qualityRequirement !== "string" ||
    !VALID_QUALITIES.has(obj.qualityRequirement as QualityRequirement)
  ) {
    errors.push(`Line ${index + 1}: invalid qualityRequirement`);
  }

  if (!isUnitFraction(obj.repeatedPrefixShare)) {
    errors.push(
      `Line ${index + 1}: repeatedPrefixShare must be a number between 0 and 1`
    );
  }

  if (!isUnitFraction(obj.batchShare)) {
    errors.push(
      `Line ${index + 1}: batchShare must be a number between 0 and 1`
    );
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      id,
      label,
      provider: obj.provider as ProviderId,
      modelId: obj.modelId as string,
      requestsPerMonth: Math.round(obj.requestsPerMonth as number),
      avgInputTokens: Math.round(obj.avgInputTokens as number),
      avgOutputTokens: Math.round(obj.avgOutputTokens as number),
      taskType: obj.taskType as TaskType,
      qualityRequirement: obj.qualityRequirement as QualityRequirement,
      repeatedPrefixShare: Number(
        (obj.repeatedPrefixShare as number).toFixed(4)
      ),
      batchShare: Number((obj.batchShare as number).toFixed(4)),
    },
  };
}

export interface ValidatedIntakePayload {
  lines: ExtractedWorkloadLine[];
  summary: string;
}

export function validateIntakePayload(
  raw: unknown
): ValidationResult<ValidatedIntakePayload> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, errors: ["Intake response must be a JSON object"] };
  }

  const obj = raw as Record<string, unknown>;
  if (!Array.isArray(obj.lines) || obj.lines.length === 0) {
    return {
      ok: false,
      errors: ["Intake response must include at least one workload line"],
    };
  }
  if (obj.lines.length > 12) {
    return {
      ok: false,
      errors: ["Intake response exceeds maximum of 12 workload lines"],
    };
  }

  const validatedLines: ExtractedWorkloadLine[] = [];
  const allErrors: string[] = [];

  obj.lines.forEach((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      allErrors.push(`Entry ${index + 1}: must be an object`);
      return;
    }

    const rec = entry as Record<string, unknown>;
    // Support either { line: {...}, inferred: {...} } or flat line with inferredFields
    const candidateLine = rec.line && typeof rec.line === "object" ? rec.line : rec;
    const lineCheck = validateWorkloadLine(candidateLine, index);
    if (!lineCheck.ok) {
      allErrors.push(...lineCheck.errors);
      return;
    }

    const rawInferred =
      rec.inferred && typeof rec.inferred === "object"
        ? (rec.inferred as Record<string, unknown>)
        : {};

    const inferred: InferredFields = {};
    const trackableKeys: Array<keyof WorkloadLineInput> = [
      "provider",
      "modelId",
      "requestsPerMonth",
      "avgInputTokens",
      "avgOutputTokens",
      "taskType",
      "qualityRequirement",
      "repeatedPrefixShare",
      "batchShare",
    ];
    for (const key of trackableKeys) {
      if (rawInferred[key] === true) {
        inferred[key] = true;
      }
    }

    validatedLines.push({
      line: lineCheck.data,
      inferred,
      note:
        typeof rec.note === "string"
          ? rec.note.trim().slice(0, 200)
          : undefined,
    });
  });

  if (allErrors.length > 0) {
    return { ok: false, errors: allErrors };
  }

  const summary =
    typeof obj.summary === "string" && obj.summary.trim().length > 0
      ? obj.summary.trim().slice(0, 400)
      : `Extracted ${validatedLines.length} workload line(s) for review.`;

  return {
    ok: true,
    data: {
      lines: validatedLines,
      summary,
    },
  };
}

export function validateLeadCapture(
  raw: unknown
): ValidationResult<LeadCaptureInput> {
  const errors: string[] = [];
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, errors: ["Request body must be an object"] };
  }

  const obj = raw as Record<string, unknown>;
  const email =
    typeof obj.email === "string" ? obj.email.trim().toLowerCase() : "";
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || email.length > 254 || !emailRegex.test(email)) {
    errors.push("A valid email address is required");
  }

  if (
    obj.spendBand !== undefined &&
    obj.spendBand !== "" &&
    (typeof obj.spendBand !== "string" ||
      !VALID_SPEND_BANDS.has(obj.spendBand as SpendBand))
  ) {
    errors.push("Invalid monthly spend band");
  }

  if (!Array.isArray(obj.workload) || obj.workload.length === 0) {
    errors.push("At least one workload line is required");
  } else if (obj.workload.length > 12) {
    errors.push("Maximum of 12 workload lines allowed");
  }

  const validatedLines: WorkloadLineInput[] = [];
  if (Array.isArray(obj.workload)) {
    obj.workload.forEach((line, i) => {
      const check = validateWorkloadLine(line, i);
      if (!check.ok) {
        errors.push(...check.errors);
      } else {
        validatedLines.push(check.data);
      }
    });
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      email,
      companyName:
        typeof obj.companyName === "string" && obj.companyName.trim()
          ? obj.companyName.trim().slice(0, 120)
          : undefined,
      role:
        typeof obj.role === "string" && obj.role.trim()
          ? obj.role.trim().slice(0, 80)
          : undefined,
      spendBand:
        typeof obj.spendBand === "string" && obj.spendBand
          ? (obj.spendBand as SpendBand)
          : undefined,
      alertOnly: obj.alertOnly === true,
      workload: validatedLines,
    },
  };
}
