import type { LeverBreakdown } from "@/lib/types";

interface LeverChartProps {
  levers: LeverBreakdown;
  currentMonthlyCost: number;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export function LeverChart({ levers, currentMonthlyCost }: LeverChartProps) {
  const items = [
    {
      label: "Model downgrade",
      sublabel: "Cheapest tier meeting quality",
      value: levers.downgradeSavings,
      colorClass: "bg-emerald-600",
    },
    {
      label: "Prompt caching",
      sublabel: "Repeated system/context prefix",
      value: levers.cachingSavings,
      colorClass: "bg-teal-600",
    },
    {
      label: "24h batch pricing",
      sublabel: "Deferrable async requests",
      value: levers.batchSavings,
      colorClass: "bg-cyan-600",
    },
    {
      label: "Confidence routing",
      sublabel: "Easy requests to small model",
      value: levers.routingSavings,
      colorClass: "bg-sky-600",
    },
    {
      label: "Meterline committed capacity",
      sublabel: "Flat 20% off optimised spend",
      value: levers.committedCapacitySavings,
      colorClass: "bg-slate-800",
    },
  ];

  const workloadSavings =
    levers.downgradeSavings +
    levers.cachingSavings +
    levers.batchSavings +
    levers.routingSavings;
  const remainingBill = Math.max(0, currentMonthlyCost - workloadSavings);
  const safeTotal = Math.max(1, currentMonthlyCost);

  const maxVal = Math.max(
    1,
    ...items.map((item) => item.value),
    currentMonthlyCost * 0.25
  );

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-7"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h3
          id="lever-chart-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Monthly Savings by Optimization Lever
        </h3>
        <p className="text-xs font-medium text-slate-600">
          Ordered sequentially — zero double-counting
        </p>
      </div>

      {/* Visual Before vs. After Stacked Comparison */}
      <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Current Monthly Bill (List Rates)</span>
            <span className="font-mono font-semibold text-slate-900">
              {formatUsd(currentMonthlyCost)}
            </span>
          </div>
          <div className="h-4 w-full overflow-hidden rounded-full bg-slate-300">
            <div className="h-full w-full bg-slate-700" />
          </div>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700">
            <span>Optimised Spend + Stacked Savings Levers</span>
            <span className="font-mono font-semibold text-emerald-800">
              {formatUsd(remainingBill)} remaining · {formatUsd(workloadSavings)}{" "}
              saved
            </span>
          </div>
          <div className="flex h-4 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full bg-slate-900 transition-all duration-300"
              style={{ width: `${(remainingBill / safeTotal) * 100}%` }}
              title={`Remaining spend: ${formatUsd(remainingBill)}`}
            />
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{
                width: `${(levers.downgradeSavings / safeTotal) * 100}%`,
              }}
              title={`Downgrade: ${formatUsd(levers.downgradeSavings)}`}
            />
            <div
              className="h-full bg-teal-500 transition-all duration-300"
              style={{
                width: `${(levers.cachingSavings / safeTotal) * 100}%`,
              }}
              title={`Prompt caching: ${formatUsd(levers.cachingSavings)}`}
            />
            <div
              className="h-full bg-cyan-500 transition-all duration-300"
              style={{
                width: `${(levers.batchSavings / safeTotal) * 100}%`,
              }}
              title={`Batch pricing: ${formatUsd(levers.batchSavings)}`}
            />
            <div
              className="h-full bg-sky-500 transition-all duration-300"
              style={{
                width: `${(levers.routingSavings / safeTotal) * 100}%`,
              }}
              title={`Routing: ${formatUsd(levers.routingSavings)}`}
            />
          </div>
        </div>
      </div>

      {/* Individual Lever Bars */}
      <div className="mt-6 space-y-4">
        {items.map((item) => {
          const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
          const shareOfBill =
            currentMonthlyCost > 0
              ? ((item.value / currentMonthlyCost) * 100).toFixed(1)
              : "0.0";
          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block h-2.5 w-2.5 rounded-full ${item.colorClass}`}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-900">
                    {item.label}
                  </span>
                  <span className="hidden text-xs text-slate-600 sm:inline">
                    — {item.sublabel}
                  </span>
                </div>
                <div className="font-mono text-sm font-semibold text-slate-900 whitespace-nowrap">
                  {formatUsd(item.value)}/mo{" "}
                  <span className="text-xs font-normal text-slate-600">
                    ({shareOfBill}%)
                  </span>
                </div>
              </div>
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
                role="progressbar"
                aria-label={item.label}
                aria-valuenow={Math.round(item.value)}
                aria-valuemin={0}
                aria-valuemax={Math.round(maxVal)}
              >
                <div
                  className={`h-full rounded-full transition-all duration-300 ${item.colorClass}`}
                  style={{ width: `${item.value > 0 ? Math.max(2, pct) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
