"use client";

import dynamic from "next/dynamic";
import { useMemo, useState, useSyncExternalStore } from "react";
import { analyzeWorkload } from "@/lib/cost-engine";
import { MAX_INTAKE_CHARS } from "@/lib/abuse-protection";
import type {
  InferredFields,
  IntakeApiResponse,
  IntakeFallbackResponse,
  WorkloadLineInput,
} from "@/lib/types";

const WorkloadEditor = dynamic(
  () => import("./WorkloadEditor").then((m) => m.WorkloadEditor),
  {
    loading: () => (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Loading workload editor...
      </div>
    ),
  }
);

const ResultsView = dynamic(
  () => import("./ResultsView").then((m) => m.ResultsView),
  {
    loading: () => (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
        Calculating cost breakdown...
      </div>
    ),
  }
);

const STORAGE_KEY = "tokencut.workload.v1";

const SAMPLE_PROMPT =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const PRESET_PROMPTS: Array<{
  label: string;
  tag: string;
  text: string;
}> = [
  {
    label: "Support bot + nightly tagger",
    tag: "Mixed stack",
    text: SAMPLE_PROMPT,
  },
  {
    label: "High-spend enterprise RAG",
    tag: ">$1k/mo savings",
    text: "We process 180k customer RAG queries per month on Claude Opus with 6k input tokens, 500 output tokens, and a shared 3k-token knowledge prefix.",
  },
  {
    label: "Already-lean small stack",
    tag: "<$50/mo check",
    text: "We classify 100k support emails a month on Llama 3.2 3B Instruct via Together AI (~500 input tokens, 60 output tokens, cheapest that works).",
  },
];

const DEFAULT_WORKLOAD: WorkloadLineInput[] = [
  {
    id: "sample-support",
    label: "Customer Support Bot",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 40_000,
    avgInputTokens: 2_500,
    avgOutputTokens: 350,
    taskType: "chat",
    qualityRequirement: "good_enough",
    repeatedPrefixShare: 0.6,
    batchShare: 0,
  },
  {
    id: "sample-tagger",
    label: "Nightly Ticket Tagger",
    provider: "openai",
    modelId: "gpt-6.3-astra",
    requestsPerMonth: 200_000,
    avgInputTokens: 800,
    avgOutputTokens: 100,
    taskType: "classification_extraction",
    qualityRequirement: "cheapest_that_works",
    repeatedPrefixShare: 0.35,
    batchShare: 1,
  },
];

interface PersistedState {
  lines: WorkloadLineInput[];
  inferredByLineId: Record<string, InferredFields>;
}

const STORAGE_EVENT = "tokencut-storage-update";

function subscribeWorkloadStorage(callback: () => void): () => void {
  window.addEventListener("storage", callback);
  window.addEventListener(STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORAGE_EVENT, callback);
  };
}

function getClientStorageSnapshot(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function getServerStorageSnapshot(): string | null {
  return null;
}

function writeWorkloadStorage(state: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    window.dispatchEvent(new Event(STORAGE_EVENT));
  } catch {
    // Ignore storage quota errors
  }
}

const STEPS: Array<{ id: "intake" | "review" | "results"; num: string; label: string; desc: string }> = [
  { id: "intake", num: "01", label: "Describe Workload", desc: "Plain-English AI or preset" },
  { id: "review", num: "02", label: "Review & Tune", desc: "Verify inferred tokens & SLAs" },
  { id: "results", num: "03", label: "Savings Audit", desc: "Deterministic breakdown & share" },
];

export function TokenCutApp() {
  const [plainText, setPlainText] = useState(SAMPLE_PROMPT);
  const rawStored = useSyncExternalStore(
    subscribeWorkloadStorage,
    getClientStorageSnapshot,
    getServerStorageSnapshot
  );

  const { lines, inferredByLineId } = useMemo<PersistedState>(() => {
    if (!rawStored) {
      return { lines: DEFAULT_WORKLOAD, inferredByLineId: {} };
    }
    try {
      const parsed = JSON.parse(rawStored) as Partial<PersistedState>;
      if (Array.isArray(parsed.lines) && parsed.lines.length > 0) {
        return {
          lines: parsed.lines,
          inferredByLineId: parsed.inferredByLineId ?? {},
        };
      }
    } catch {
      // Ignore corrupt localStorage and fall back to sample defaults
    }
    return { lines: DEFAULT_WORKLOAD, inferredByLineId: {} };
  }, [rawStored]);

  const [step, setStep] = useState<"intake" | "review" | "results">("intake");
  const [loadingIntake, setLoadingIntake] = useState(false);
  const [intakeBanner, setIntakeBanner] = useState<{
    tone: "info" | "fallback";
    text: string;
  } | null>(null);

  const summary = useMemo(
    () => (step === "intake" ? null : analyzeWorkload(lines)),
    [lines, step]
  );
  const totalRequests = useMemo(
    () => lines.reduce((sum, l) => sum + l.requestsPerMonth, 0),
    [lines]
  );

  async function handlePlainEnglishSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoadingIntake(true);
    setIntakeBanner(null);

    try {
      const res = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: plainText }),
      });

      const data = (await res.json()) as
        | IntakeApiResponse
        | IntakeFallbackResponse;

      if (!data.ok) {
        setIntakeBanner({
          tone: "fallback",
          text: data.message,
        });
        setStep("review");
        return;
      }

      const nextLines = data.lines.map((item) => item.line);
      const nextInferred: Record<string, InferredFields> = {};
      for (const item of data.lines) {
        nextInferred[item.line.id] = item.inferred;
      }

      writeWorkloadStorage({
        lines: nextLines,
        inferredByLineId: nextInferred,
      });
      setIntakeBanner({
        tone: "info",
        text: `${data.summary} Review any "Inferred" fields below before calculating.`,
      });
      setStep("review");
    } catch {
      setIntakeBanner({
        tone: "fallback",
        text: "Network error reaching the AI parser. You can edit the manual form directly below.",
      });
      setStep("review");
    } finally {
      setLoadingIntake(false);
    }
  }

  function handleResetSample() {
    writeWorkloadStorage({ lines: DEFAULT_WORKLOAD, inferredByLineId: {} });
    setIntakeBanner(null);
    setStep("review");
  }

  return (
    <div id="optimizer" className="space-y-6">
      {/* 3-Step Interactive Stepper */}
      <nav aria-label="Audit workflow steps">
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {STEPS.map((item) => {
            const isActive = step === item.id;
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setStep(item.id)}
                  aria-current={isActive ? "step" : undefined}
                  className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-all ${
                    isActive
                      ? "border-emerald-600 bg-white shadow-sm ring-2 ring-emerald-600/15"
                      : "border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold ${
                      isActive
                        ? "bg-emerald-700 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {item.num}
                  </span>
                  <div>
                    <p
                      className={`text-sm font-semibold ${
                        isActive ? "text-slate-900" : "text-slate-700"
                      }`}
                    >
                      {item.label}
                    </p>
                    <p className="text-xs text-slate-600">{item.desc}</p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* Step 1: Plain-English Intake */}
      {step === "intake" && (
        <section
          aria-labelledby="intake-heading"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-900">
                Step 1 · Plain-English AI Parser
              </span>
              <h2
                id="intake-heading"
                className="mt-2 text-xl font-bold text-slate-900"
              >
                Describe your LLM workloads in plain English
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Don&apos;t guess token counts by hand. Gemini extracts structured
                lines and marks any inferred assumptions for your review.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStep("review")}
              className="self-start rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Skip AI &amp; edit manually &rarr;
            </button>
          </div>

          <form onSubmit={handlePlainEnglishSubmit} className="mt-5 space-y-4">
            <div className="space-y-2">
              <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Quick sample workloads
              </span>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {PRESET_PROMPTS.map((preset) => {
                  const selected = plainText.trim() === preset.text.trim();
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setPlainText(preset.text)}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? "border-emerald-600 bg-emerald-50/70"
                          : "border-slate-200 bg-slate-50/60 hover:bg-slate-100"
                      }`}
                    >
                      <span className="inline-block rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 border border-slate-200">
                        {preset.tag}
                      </span>
                      <p className="mt-1.5 text-xs font-semibold text-slate-900">
                        {preset.label}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="plain-english-input"
                className="block text-xs font-semibold uppercase tracking-wide text-slate-600"
              >
                Your workload description
              </label>
              <textarea
                id="plain-english-input"
                rows={4}
                maxLength={MAX_INTAKE_CHARS}
                value={plainText}
                onChange={(e) => setPlainText(e.target.value)}
                placeholder="e.g. We run a RAG chatbot on Claude Opus (~100k chats/mo, 4k token context) plus an overnight summarizer..."
                className="mt-2 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-slate-600">
                  {plainText.length} / {MAX_INTAKE_CHARS} characters · Validated
                  against schema before math runs
                </span>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setStep("results")}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Preview saved audit ({lines.length} lines)
                  </button>
                  <button
                    type="submit"
                    disabled={loadingIntake || plainText.trim().length < 10}
                    className="rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {loadingIntake
                      ? "Extracting fields..."
                      : "Extract Workload Fields →"}
                  </button>
                </div>
              </div>
            </div>
          </form>

          {/* Supported 6-Provider Strip */}
          <div className="mt-6 border-t border-slate-100 pt-5">
            <p className="text-xs font-medium text-slate-600">
              Models priced &amp; benchmarked across 6 providers (18 tiers):
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {[
                "OpenAI (GPT-6.3 / Sol / Luna)",
                "Anthropic (Opus / Sonnet / Haiku 5.5)",
                "Google (Gemini 4 Carbon / Hydrogen)",
                "Mistral (Large 4 / Large 3 / Ministral)",
                "DeepSeek (V4 Pro / Flash)",
                "Together AI (Llama 4 & 3.x)",
              ].map((badge) => (
                <span
                  key={badge}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Step 2: Review & Edit */}
      {step === "review" && (
        <div className="space-y-4">
          {/* Active Workload Snapshot Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 text-xs">
            <div className="flex flex-wrap items-center gap-4 text-slate-700">
              <span>
                <strong className="text-slate-900">{lines.length}</strong>{" "}
                workload line(s)
              </span>
              <span>
                <strong className="font-mono text-slate-900">
                  {totalRequests.toLocaleString("en-US")}
                </strong>{" "}
                requests / month
              </span>
              <span>
                Current list estimate:{" "}
                <strong className="font-mono text-slate-900">
                  $
                  {Math.round(
                    summary?.totalCurrentMonthlyCost ?? 0
                  ).toLocaleString("en-US")}
                  /mo
                </strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStep("intake")}
              className="font-semibold text-emerald-800 underline hover:text-emerald-950"
            >
              &larr; Back to Plain-English intake
            </button>
          </div>

          {intakeBanner && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm ${
                intakeBanner.tone === "fallback"
                  ? "border border-amber-300 bg-amber-50 text-amber-950"
                  : "border border-emerald-200 bg-emerald-50 text-emerald-950"
              }`}
            >
              {intakeBanner.text}
            </div>
          )}

          <WorkloadEditor
            lines={lines}
            inferredByLineId={inferredByLineId}
            onChangeLines={(nextLines, nextInferred) => {
              writeWorkloadStorage({
                lines: nextLines,
                inferredByLineId: nextInferred,
              });
            }}
            onCalculate={() => {
              setStep("results");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onResetSample={handleResetSample}
          />
        </div>
      )}

      {/* Step 3: Results */}
      {step === "results" && summary && (
        <ResultsView
          summary={summary}
          workload={lines}
          onEditInputs={() => setStep("review")}
        />
      )}
    </div>
  );
}
