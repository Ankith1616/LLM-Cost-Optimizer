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

  const maxVal = Math.max(
    1,
    ...items.map((item) => item.value),
    currentMonthlyCost * 0.25
  );

  return (
    <section
      aria-labelledby="lever-chart-heading"
      className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
        <h3
          id="lever-chart-heading"
          className="text-lg font-semibold text-slate-900"
        >
          Monthly Savings by Optimization Lever
        </h3>
        <p className="text-xs text-slate-600">
          Ordered sequentially — zero double-counting
        </p>
      </div>

      <div className="mt-5 space-y-4">
        {items.map((item) => {
          const pct = Math.min(100, Math.round((item.value / maxVal) * 100));
          const shareOfBill =
            currentMonthlyCost > 0
              ? ((item.value / currentMonthlyCost) * 100).toFixed(1)
              : "0.0";
          return (
            <div key={item.label} className="space-y-1.5">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <div>
                  <span className="font-medium text-slate-900">
                    {item.label}
                  </span>
                  <span className="ml-2 text-xs text-slate-600">
                    {item.sublabel}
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
                className="h-3 w-full overflow-hidden rounded-full bg-slate-100"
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
