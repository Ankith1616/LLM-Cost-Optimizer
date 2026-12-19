"use client";

import {
  MODEL_CATALOG,
  PROVIDER_LABELS,
  TASK_LABELS,
  getModelsByProvider,
} from "@/lib/catalog";
import type {
  InferredFields,
  ProviderId,
  QualityRequirement,
  TaskType,
  WorkloadLineInput,
} from "@/lib/types";

interface WorkloadEditorProps {
  lines: WorkloadLineInput[];
  inferredByLineId: Record<string, InferredFields>;
  onChangeLines: (
    nextLines: WorkloadLineInput[],
    nextInferred: Record<string, InferredFields>
  ) => void;
  onCalculate: () => void;
  onResetSample: () => void;
}

const PROVIDERS = Object.keys(PROVIDER_LABELS) as ProviderId[];
const TASKS = Object.keys(TASK_LABELS) as TaskType[];

const QUALITY_OPTIONS: Array<{ value: QualityRequirement; label: string }> = [
  { value: "must_stay_frontier", label: "Must stay frontier" },
  { value: "good_enough", label: "Good enough is fine" },
  { value: "cheapest_that_works", label: "Cheapest that works" },
];

function InferredBadge({ show }: { show?: boolean }) {
  if (!show) return null;
  return (
    <span className="ml-1.5 inline-flex items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900">
      Inferred
    </span>
  );
}

export function createBlankLine(index: number): WorkloadLineInput {
  const defaultModel = MODEL_CATALOG[0];
  return {
    id: `line-${Date.now()}-${index}`,
    label: `Workload ${index}`,
    provider: defaultModel.provider,
    modelId: defaultModel.id,
    requestsPerMonth: 25_000,
    avgInputTokens: 1_500,
    avgOutputTokens: 300,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.3,
    batchShare: 0,
  };
}

export function WorkloadEditor({
  lines,
  inferredByLineId,
  onChangeLines,
  onCalculate,
  onResetSample,
}: WorkloadEditorProps) {
  function updateField<K extends keyof WorkloadLineInput>(
    index: number,
    field: K,
    value: WorkloadLineInput[K]
  ) {
    const target = lines[index];
    const nextLine: WorkloadLineInput = { ...target, [field]: value };

    if (field === "provider") {
      const providerModels = getModelsByProvider(value as ProviderId);
      if (providerModels.length > 0) {
        nextLine.modelId = providerModels[0].id;
      }
    }

    const nextLines = lines.map((l, i) => (i === index ? nextLine : l));
    const currentInferred = { ...(inferredByLineId[target.id] ?? {}) };
    delete currentInferred[field];
    if (field === "provider") {
      delete currentInferred.modelId;
    }

    onChangeLines(nextLines, {
      ...inferredByLineId,
      [target.id]: currentInferred,
    });
  }

  function addLine() {
    onChangeLines(
      [...lines, createBlankLine(lines.length + 1)],
      inferredByLineId
    );
  }

  function removeLine(index: number) {
    if (lines.length <= 1) return;
    const removed = lines[index];
    const nextInferred = { ...inferredByLineId };
    delete nextInferred[removed.id];
    onChangeLines(
      lines.filter((_, i) => i !== index),
      nextInferred
    );
  }

  const hasAnyInferred = lines.some((l) =>
    Object.values(inferredByLineId[l.id] ?? {}).some(Boolean)
  );

  return (
    <section
      aria-labelledby="review-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="review-heading"
            className="text-xl font-semibold text-slate-900"
          >
            Review & Edit Workload Lines
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Verify token counts and quality needs before running the cost
            engine. Changes save automatically in your browser.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetSample}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset sample
          </button>
          <button
            type="button"
            onClick={addLine}
            disabled={lines.length >= 12}
            className="rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
          >
            + Add workload line
          </button>
        </div>
      </div>

      {hasAnyInferred && (
        <div
          role="status"
          className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950"
        >
          Fields marked with{" "}
          <span className="inline-flex items-center rounded-full bg-amber-200 px-2 py-0.5 text-xs font-semibold text-amber-950">
            Inferred
          </span>{" "}
          were estimated from your plain-English description. Edit any value
          before calculating.
        </div>
      )}

      <div className="mt-5 space-y-6">
        {lines.map((line, idx) => {
          const inferred = inferredByLineId[line.id] ?? {};
          const providerModels = getModelsByProvider(line.provider);

          return (
            <fieldset
              key={line.id}
              className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5"
            >
              <legend className="sr-only">
                Workload line {idx + 1}: {line.label}
              </legend>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex-1 min-w-[220px]">
                  <label
                    htmlFor={`label-${line.id}`}
                    className="block text-xs font-semibold uppercase tracking-wide text-slate-700"
                  >
                    Workload name
                  </label>
                  <input
                    id={`label-${line.id}`}
                    type="text"
                    value={line.label}
                    maxLength={120}
                    onChange={(e) => updateField(idx, "label", e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>
                {lines.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeLine(idx)}
                    className="mt-4 rounded-lg border border-rose-200 bg-white px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label
                    htmlFor={`provider-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Current provider
                    <InferredBadge show={inferred.provider} />
                  </label>
                  <select
                    id={`provider-${line.id}`}
                    value={line.provider}
                    onChange={(e) =>
                      updateField(idx, "provider", e.target.value as ProviderId)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                  >
                    {PROVIDERS.map((p) => (
                      <option key={p} value={p}>
                        {PROVIDER_LABELS[p]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`model-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Current model
                    <InferredBadge show={inferred.modelId} />
                  </label>
                  <select
                    id={`model-${line.id}`}
                    value={line.modelId}
                    onChange={(e) =>
                      updateField(idx, "modelId", e.target.value)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                  >
                    {providerModels.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} (${m.inputPer1M}/${m.outputPer1M} per 1M)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`task-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Task type
                    <InferredBadge show={inferred.taskType} />
                  </label>
                  <select
                    id={`task-${line.id}`}
                    value={line.taskType}
                    onChange={(e) =>
                      updateField(idx, "taskType", e.target.value as TaskType)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                  >
                    {TASKS.map((t) => (
                      <option key={t} value={t}>
                        {TASK_LABELS[t]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`req-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Requests / month
                    <InferredBadge show={inferred.requestsPerMonth} />
                  </label>
                  <input
                    id={`req-${line.id}`}
                    type="number"
                    min={1}
                    max={10000000000}
                    value={line.requestsPerMonth}
                    onChange={(e) =>
                      updateField(
                        idx,
                        "requestsPerMonth",
                        Math.max(1, Number(e.target.value) || 1)
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`in-tok-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Avg input tokens / req
                    <InferredBadge show={inferred.avgInputTokens} />
                  </label>
                  <input
                    id={`in-tok-${line.id}`}
                    type="number"
                    min={1}
                    max={1000000}
                    value={line.avgInputTokens}
                    onChange={(e) =>
                      updateField(
                        idx,
                        "avgInputTokens",
                        Math.max(1, Number(e.target.value) || 1)
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`out-tok-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Avg output tokens / req
                    <InferredBadge show={inferred.avgOutputTokens} />
                  </label>
                  <input
                    id={`out-tok-${line.id}`}
                    type="number"
                    min={1}
                    max={384000}
                    value={line.avgOutputTokens}
                    onChange={(e) =>
                      updateField(
                        idx,
                        "avgOutputTokens",
                        Math.max(1, Number(e.target.value) || 1)
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`qual-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Quality requirement
                    <InferredBadge show={inferred.qualityRequirement} />
                  </label>
                  <select
                    id={`qual-${line.id}`}
                    value={line.qualityRequirement}
                    onChange={(e) =>
                      updateField(
                        idx,
                        "qualityRequirement",
                        e.target.value as QualityRequirement
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
                  >
                    {QUALITY_OPTIONS.map((q) => (
                      <option key={q.value} value={q.value}>
                        {q.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`prefix-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Repeated prefix share (
                    {Math.round(line.repeatedPrefixShare * 100)}%)
                    <InferredBadge show={inferred.repeatedPrefixShare} />
                  </label>
                  <input
                    id={`prefix-${line.id}`}
                    type="range"
                    min={0}
                    max={95}
                    step={5}
                    value={Math.round(line.repeatedPrefixShare * 100)}
                    onChange={(e) =>
                      updateField(
                        idx,
                        "repeatedPrefixShare",
                        Number(e.target.value) / 100
                      )
                    }
                    className="mt-3 w-full accent-emerald-700"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`batch-${line.id}`}
                    className="block text-xs font-medium text-slate-700"
                  >
                    Can wait 24h for batch (
                    {Math.round(line.batchShare * 100)}%)
                    <InferredBadge show={inferred.batchShare} />
                  </label>
                  <input
                    id={`batch-${line.id}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={Math.round(line.batchShare * 100)}
                    onChange={(e) =>
                      updateField(idx, "batchShare", Number(e.target.value) / 100)
                    }
                    className="mt-3 w-full accent-emerald-700"
                  />
                </div>
              </div>
            </fieldset>
          );
        })}
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-slate-600">
          100% deterministic math from published December 2026 provider rates —
          zero AI guesswork in pricing.
        </p>
        <button
          type="button"
          onClick={onCalculate}
          className="inline-flex items-center justify-center rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
        >
          Calculate Cost Breakdown &rarr;
        </button>
      </div>
    </section>
  );
}
