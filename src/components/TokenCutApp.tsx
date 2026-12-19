"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { analyzeWorkload } from "@/lib/cost-engine";
import { MAX_INTAKE_CHARS } from "@/lib/abuse-protection";
import type {
  InferredFields,
  IntakeApiResponse,
  IntakeFallbackResponse,
  WorkloadLineInput,
} from "@/lib/types";
import { WorkloadEditor } from "./WorkloadEditor";
import { ResultsView } from "./ResultsView";

const STORAGE_KEY = "tokencut.workload.v1";

const SAMPLE_PROMPT =
  "We run a support bot on GPT-4-class models, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets.";

const PRESET_PROMPTS: Array<{ label: string; text: string }> = [
  {
    label: "Support bot + nightly tagger",
    text: SAMPLE_PROMPT,
  },
  {
    label: "High-spend enterprise RAG",
    text: "We process 180k customer RAG queries per month on Claude Opus with 6k input tokens, 500 output tokens, and a shared 3k-token knowledge prefix.",
  },
  {
    label: "Already-lean small stack",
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

  const [step, setStep] = useState<"review" | "results">("review");
  const [loadingIntake, setLoadingIntake] = useState(false);
  const [intakeBanner, setIntakeBanner] = useState<{
    tone: "info" | "fallback";
    text: string;
  } | null>(null);

  const summary = useMemo(() => analyzeWorkload(lines), [lines]);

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
    <div id="optimizer" className="space-y-8">
      {/* Plain-English Intake */}
      <section
        aria-labelledby="intake-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="intake-heading"
              className="text-lg font-semibold text-slate-900"
            >
              1. Describe Your Workload in Plain English (Optional AI Intake)
            </h2>
            <p className="mt-0.5 text-sm text-slate-600">
              Skip token math — describe your setup and review the extracted
              fields before any cost is calculated.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStep("review");
              document
                .getElementById("review-heading")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
            className="self-start text-xs font-semibold text-emerald-800 underline hover:text-emerald-950"
          >
            Skip AI &amp; use manual form
          </button>
        </div>

        <form onSubmit={handlePlainEnglishSubmit} className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-slate-600">
              Try an example:
            </span>
            {PRESET_PROMPTS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                onClick={() => setPlainText(preset.text)}
                className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div>
            <label htmlFor="plain-english-input" className="sr-only">
              Describe your LLM workloads
            </label>
            <textarea
              id="plain-english-input"
              rows={3}
              maxLength={MAX_INTAKE_CHARS}
              value={plainText}
              onChange={(e) => setPlainText(e.target.value)}
              placeholder="e.g. We run a RAG chatbot on Claude Opus (~100k chats/mo, 4k token context) plus an overnight summarizer..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
            />
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                {plainText.length} / {MAX_INTAKE_CHARS} characters
              </span>
              <button
                type="submit"
                disabled={loadingIntake || plainText.trim().length < 10}
                className="rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {loadingIntake
                  ? "Extracting structured fields..."
                  : "Extract Workload Fields"}
              </button>
            </div>
          </div>
        </form>

        {intakeBanner && (
          <div
            role="status"
            className={`mt-4 rounded-xl px-4 py-3 text-sm ${
              intakeBanner.tone === "fallback"
                ? "border border-amber-300 bg-amber-50 text-amber-950"
                : "border border-emerald-200 bg-emerald-50 text-emerald-950"
            }`}
          >
            {intakeBanner.text}
          </div>
        )}
      </section>

      {/* Step 2 (Review) or Step 3 (Results) */}
      {step === "review" ? (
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
      ) : (
        <ResultsView
          summary={summary}
          workload={lines}
          onEditInputs={() => setStep("review")}
        />
      )}
    </div>
  );
}
