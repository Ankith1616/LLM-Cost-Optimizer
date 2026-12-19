"use client";

import { useState } from "react";
import type {
  SpendBand,
  WorkloadCostSummary,
  WorkloadLineInput,
} from "@/lib/types";
import { LeverChart } from "./LeverChart";

interface ResultsViewProps {
  summary: WorkloadCostSummary;
  workload: WorkloadLineInput[];
  onEditInputs: () => void;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

const SPEND_BANDS: Array<{ value: SpendBand; label: string }> = [
  { value: "under_500", label: "Under $500 / mo" },
  { value: "500_to_2k", label: "$500 – $2,000 / mo" },
  { value: "2k_to_10k", label: "$2,000 – $10,000 / mo" },
  { value: "10k_to_50k", label: "$10,000 – $50,000 / mo" },
  { value: "over_50k", label: "Over $50,000 / mo" },
];

export function ResultsView({
  summary,
  workload,
  onEditInputs,
}: ResultsViewProps) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [spendBand, setSpendBand] = useState<SpendBand | "">("");
  const [submitState, setSubmitState] = useState<
    "idle" | "submitting" | "saved" | "error"
  >("idle");
  const [submitMessage, setSubmitMessage] = useState("");
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const isHighSavings = summary.savingsBand === "high";
  const isMinimalSavings = summary.savingsBand === "minimal";

  const pctSaved =
    summary.totalCurrentMonthlyCost > 0
      ? Math.round(
          (summary.totalMonthlySavings / summary.totalCurrentMonthlyCost) * 100
        )
      : 0;

  async function handleLeadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitState("submitting");
    setSubmitMessage("");

    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          companyName: companyName || undefined,
          role: role || undefined,
          spendBand: spendBand || undefined,
          alertOnly: isMinimalSavings,
          workload,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        sharePath?: string;
        message?: string;
        error?: string;
      };

      if (!res.ok || !data.ok) {
        setSubmitState("error");
        setSubmitMessage(
          data.error ||
            "Could not save your report right now. Please check your email and try again."
        );
        return;
      }

      setSubmitState("saved");
      setSubmitMessage(
        data.message ||
          "Report saved. Check your inbox for your shareable breakdown link."
      );
      if (data.sharePath) {
        setShareUrl(`${window.location.origin}${data.sharePath}`);
      }
    } catch {
      setSubmitState("error");
      setSubmitMessage("Network error while saving report. Please try again.");
    }
  }

  return (
    <div className="space-y-8">
      {/* Headline Numbers */}
      <section
        aria-labelledby="results-headline"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Deterministic Cost Audit
            </p>
            <h2
              id="results-headline"
              className="mt-1 text-2xl font-bold tracking-tight text-slate-900"
            >
              Your LLM Optimization Report
            </h2>
          </div>
          <button
            type="button"
            onClick={onEditInputs}
            className="self-start rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            &larr; Edit workload inputs
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
              Current monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-slate-900">
              {formatUsd(summary.totalCurrentMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-slate-600">
              {formatUsd(summary.totalCurrentMonthlyCost * 12)} / year at list
              rates
            </p>
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-900">
              Optimised monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-emerald-900">
              {formatUsd(summary.totalOptimisedMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-emerald-800">
              {pctSaved}% reduction before committed capacity
            </p>
          </div>

          <div className="rounded-xl border border-slate-900 bg-slate-900 p-5 text-white">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-300">
              Annual savings
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-emerald-400">
              {formatUsd(summary.totalAnnualSavings)}
            </p>
            <p className="mt-1 text-xs text-slate-300">
              {formatUsd(summary.totalMonthlySavings)} / month saved
            </p>
          </div>
        </div>

        {/* Conditional Threshold Callouts */}
        {isHighSavings && (
          <div className="mt-6 rounded-xl border-2 border-emerald-600 bg-emerald-950 p-5 text-white">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  High-Impact Workload ({formatUsd(summary.totalMonthlySavings)}
                  +/mo identified)
                </p>
                <h3 className="mt-1 text-lg font-bold">
                  Unlock an extra{" "}
                  {formatUsd(summary.totalMeterlineAdditionalSavings)}/mo (
                  {formatUsd(summary.totalMeterlineAdditionalSavings * 12)}/yr)
                  with Meterline
                </h3>
                <p className="mt-1 text-sm text-slate-200">
                  At your volume, Meterline&apos;s flat 20% committed capacity
                  discount + automatic confidence-routing gateway drops your
                  bill to{" "}
                  <strong className="font-mono text-emerald-300">
                    {formatUsd(summary.totalWithMeterlineMonthlyCost)}/mo
                  </strong>
                  .
                </p>
              </div>
              <a
                href="#save-report"
                className="shrink-0 rounded-xl bg-emerald-500 px-5 py-3 text-center text-sm font-semibold text-slate-950 hover:bg-emerald-400"
              >
                Book Meterline Call &amp; Save Report
              </a>
            </div>
          </div>
        )}

        {isMinimalSavings && (
          <div className="mt-6 rounded-xl border border-slate-300 bg-slate-100 p-5 text-slate-900">
            <h3 className="text-base font-semibold">
              Your stack is already cost-efficient
            </h3>
            <p className="mt-1 text-sm text-slate-700">
              Projected savings are under $50/month (
              {formatUsd(summary.totalMonthlySavings)}/mo). We won&apos;t invent
              fake savings or recommend switching models unnecessarily. Leave
              your email below if you want price-drop alerts when providers cut
              rates for your models.
            </p>
          </div>
        )}

        {!isHighSavings && !isMinimalSavings && (
          <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 px-5 py-4 text-sm text-slate-800">
            <strong className="font-semibold">
              Optional Meterline Committed Capacity:
            </strong>{" "}
            Applying Meterline&apos;s flat 20% committed-use discount on top of
            these optimizations lowers monthly spend further to{" "}
            <span className="font-mono font-semibold text-emerald-800">
              {formatUsd(summary.totalWithMeterlineMonthlyCost)}/mo
            </span>{" "}
            (an extra {formatUsd(summary.totalMeterlineAdditionalSavings)}/mo).
          </div>
        )}
      </section>

      {/* Lever Chart */}
      <LeverChart
        levers={summary.aggregateLevers}
        currentMonthlyCost={summary.totalCurrentMonthlyCost}
      />

      {/* Methodology Note */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 text-xs text-slate-700">
        <p className="font-semibold text-slate-900">
          How levers are ordered (non-double-counting guarantee)
        </p>
        <p className="mt-1 leading-relaxed">
          1) <strong>Model downgrade</strong> selects the cheapest eligible
          model meeting your quality requirement. 2) <strong>Prompt caching</strong>{" "}
          is calculated strictly on that recommended model (never the replaced
          model), assuming 95% cache hit rate when your prefix meets the
          provider&apos;s token floor. 3) <strong>24h batch pricing</strong>{" "}
          applies to your deferrable traffic share, respecting non-stacking
          providers like Together AI. 4) <strong>Confidence routing</strong>{" "}
          routes a conservative share of easy requests (45% classification, 35%
          chat/RAG, 30% summarisation, 20% code, 15% agentic) to a capable
          smallest-tier model only when the recommended model isn&apos;t already
          smallest-tier.
        </p>
      </section>

      {/* Per-Line Breakdown & Top 3 Options */}
      <section aria-labelledby="per-line-heading" className="space-y-6">
        <h3
          id="per-line-heading"
          className="text-xl font-semibold text-slate-900"
        >
          Per-Workload Breakdown
        </h3>

        {summary.lines.map((line) => (
          <article
            key={line.lineId}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h4 className="text-lg font-semibold text-slate-900">
                  {line.label}
                </h4>
                <p className="mt-1 text-sm text-slate-700">{line.reason}</p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
                  Line savings
                </p>
                <p className="font-mono text-2xl font-bold text-emerald-700">
                  {formatUsd(line.monthlySavings)}/mo
                </p>
                <p className="text-xs text-slate-600">
                  {formatUsd(line.annualSavings)}/yr
                </p>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-xs text-slate-600">Current</span>
                <p className="font-semibold text-slate-900">
                  {line.currentModel.name}
                </p>
                <p className="font-mono text-xs text-slate-700">
                  {formatUsd(line.currentMonthlyCost)}/mo
                </p>
              </div>
              <div className="rounded-lg bg-emerald-50 p-3">
                <span className="text-xs text-emerald-900">Recommended</span>
                <p className="font-semibold text-emerald-950">
                  {line.recommendedModel.name}
                </p>
                <p className="font-mono text-xs text-emerald-900">
                  {formatUsd(line.optimisedMonthlyCost)}/mo
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <span className="text-xs text-slate-600">Lever splits</span>
                <p className="mt-0.5 font-mono text-xs text-slate-800">
                  Downgrade {formatUsd(line.levers.downgradeSavings)} · Cache{" "}
                  {formatUsd(line.levers.cachingSavings)} · Batch{" "}
                  {formatUsd(line.levers.batchSavings)} · Route{" "}
                  {formatUsd(line.levers.routingSavings)}
                </p>
              </div>
            </div>

            {/* Top 3 Model Options Comparison */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-600">
                    <th className="py-2 pr-4 font-semibold">Top 3 Options</th>
                    <th className="py-2 pr-4 font-semibold">Quality Tier</th>
                    <th className="py-2 pr-4 font-semibold">Est. Monthly</th>
                    <th className="py-2 font-semibold">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {line.topThreeOptions.map((opt) => (
                    <tr key={opt.model.id}>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">
                        {opt.model.name}{" "}
                        <span className="text-xs font-normal text-slate-600">
                          ({opt.model.providerName})
                        </span>
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium capitalize text-slate-800">
                          {opt.capabilityTier}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                        {formatUsd(opt.monthlyCost)}
                      </td>
                      <td className="py-2.5 text-xs text-slate-700">
                        {opt.tradeOff}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </section>

      {/* Post-Results Email & Lead Capture */}
      <section
        id="save-report"
        aria-labelledby="save-report-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <h3
          id="save-report-heading"
          className="text-xl font-semibold text-slate-900"
        >
          {isMinimalSavings
            ? "Tell me when prices drop for my stack"
            : isHighSavings
            ? "Save your report & request a Meterline capacity review"
            : "Email & save your shareable report"}
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          Get a permanent link to this breakdown. Public share links strip your
          email and company name automatically.
        </p>

        <form onSubmit={handleLeadSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="lead-email"
                className="block text-xs font-semibold text-slate-700"
              >
                Work email *
              </label>
              <input
                id="lead-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-company"
                className="block text-xs font-semibold text-slate-700"
              >
                Company (optional)
              </label>
              <input
                id="lead-company"
                type="text"
                maxLength={120}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Acme AI"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-role"
                className="block text-xs font-semibold text-slate-700"
              >
                Role (optional)
              </label>
              <input
                id="lead-role"
                type="text"
                maxLength={80}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="VP Engineering / Founder"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="lead-band"
                className="block text-xs font-semibold text-slate-700"
              >
                Monthly LLM spend band (optional)
              </label>
              <select
                id="lead-band"
                value={spendBand}
                onChange={(e) =>
                  setSpendBand(e.target.value as SpendBand | "")
                }
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-hidden focus:ring-2 focus:ring-emerald-600/20"
              >
                <option value="">Prefer not to say</option>
                {SPEND_BANDS.map((b) => (
                  <option key={b.value} value={b.value}>
                    {b.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitState === "submitting"}
            className="inline-flex items-center justify-center rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {submitState === "submitting"
              ? "Saving report..."
              : isMinimalSavings
              ? "Notify me on price drops"
              : isHighSavings
              ? "Save Report & Request Meterline Call"
              : "Send Me This Report"}
          </button>

          {submitMessage && (
            <div
              role="status"
              className={`rounded-xl px-4 py-3 text-sm ${
                submitState === "error"
                  ? "border border-rose-200 bg-rose-50 text-rose-900"
                  : "border border-emerald-200 bg-emerald-50 text-emerald-950"
              }`}
            >
              <p>{submitMessage}</p>
              {shareUrl && (
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <a
                    href={shareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-xs font-semibold underline"
                  >
                    Open Public Report ({shareUrl})
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(shareUrl).catch(() => {});
                    }}
                    className="rounded-md border border-emerald-700 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                  >
                    Copy link
                  </button>
                </div>
              )}
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
