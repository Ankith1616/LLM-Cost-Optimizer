import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LeverChart } from "@/components/LeverChart";
import { TASK_LABELS } from "@/lib/catalog";
import { getPublicReportById } from "@/lib/report-store";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    return {
      title: "Report Not Found — TokenCut by Meterline",
    };
  }

  const annual = formatUsd(report.summary.totalAnnualSavings);
  const current = formatUsd(report.summary.totalCurrentMonthlyCost);
  const optimised = formatUsd(report.summary.totalOptimisedMonthlyCost);

  const title = `Save ${annual}/yr on LLM APIs — TokenCut Audit`;
  const description = `Optimising ${report.summary.lines.length} LLM workload(s) cuts monthly spend from ${current}/mo to ${optimised}/mo.`;
  const ogImage = `/api/og/${encodeURIComponent(id)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage],
    },
  };
}

async function PublicReportContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const report = await getPublicReportById(id);

  if (!report) {
    notFound();
  }

  const { summary, workload } = report;
  const pctSaved =
    summary.totalCurrentMonthlyCost > 0
      ? Math.round(
          (summary.totalMonthlySavings / summary.totalCurrentMonthlyCost) * 100
        )
      : 0;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 space-y-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Shared Public Report · PII Stripped
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              LLM Cost Optimization Breakdown
            </h1>
            <p className="mt-1 text-xs text-slate-600">
              Generated {new Date(report.createdAt).toLocaleDateString("en-US")}{" "}
              · Email and company name are excluded from public links.
            </p>
          </div>
          <Link
            href="/"
            className="self-start rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Run Your Own Audit &rarr;
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-600">
              Current monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-slate-900">
              {formatUsd(summary.totalCurrentMonthlyCost)}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-emerald-900">
              Optimised monthly spend
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-emerald-900">
              {formatUsd(summary.totalOptimisedMonthlyCost)}
            </p>
            <p className="mt-1 text-xs text-emerald-800">{pctSaved}% saved</p>
          </div>
          <div className="rounded-xl border border-slate-900 bg-slate-900 p-5 text-white">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-300">
              Annual savings
            </p>
            <p className="mt-2 font-mono text-3xl font-bold text-emerald-400">
              {formatUsd(summary.totalAnnualSavings)}
            </p>
          </div>
        </div>
      </div>

      <LeverChart
        levers={summary.aggregateLevers}
        currentMonthlyCost={summary.totalCurrentMonthlyCost}
      />

      <section className="space-y-5">
        <h2 className="text-xl font-semibold text-slate-900">
          Workloads &amp; Recommendations
        </h2>
        {summary.lines.map((line, idx) => {
          const inputLine = workload[idx];
          return (
            <article
              key={line.lineId}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
            >
              <div className="flex flex-col gap-2 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-slate-900">
                    {line.label}
                  </h3>
                  {inputLine && (
                    <p className="mt-0.5 text-xs text-slate-600">
                      {TASK_LABELS[inputLine.taskType]} ·{" "}
                      {inputLine.requestsPerMonth.toLocaleString("en-US")}{" "}
                      req/mo · {inputLine.avgInputTokens} in /{" "}
                      {inputLine.avgOutputTokens} out tokens
                    </p>
                  )}
                  <p className="mt-1 text-sm text-slate-700">{line.reason}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-mono text-xl font-bold text-emerald-700">
                    {formatUsd(line.monthlySavings)}/mo saved
                  </p>
                  <p className="text-xs text-slate-600">
                    {line.currentModel.name} &rarr; {line.recommendedModel.name}
                  </p>
                </div>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}

export default function PublicReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-700 font-mono text-sm font-bold text-white">
              TC
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">
              TokenCut
            </span>
          </Link>
          <Link
            href="/"
            className="rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            Audit My LLM Spend
          </Link>
        </div>
      </header>

      <Suspense
        fallback={
          <div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-600">
            Loading public cost audit...
          </div>
        }
      >
        <PublicReportContent params={params} />
      </Suspense>
    </div>
  );
}
