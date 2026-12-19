import { ImageResponse } from "next/og";
import { getPublicReportById } from "@/lib/report-store";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const report = await getPublicReportById(id);

  const currentMonthly = report
    ? formatUsd(report.summary.totalCurrentMonthlyCost)
    : "$—";
  const optimisedMonthly = report
    ? formatUsd(report.summary.totalOptimisedMonthlyCost)
    : "$—";
  const annualSavings = report
    ? formatUsd(report.summary.totalAnnualSavings)
    : "$—";
  const lineCount = report ? report.summary.lines.length : 0;

  return new ImageResponse(
    (
      <div
        style={{
          height: "100%",
          width: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                backgroundColor: "#059669",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "22px",
                fontWeight: 700,
                color: "#ffffff",
              }}
            >
              TC
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "26px", fontWeight: 700 }}>
                TokenCut by Meterline
              </span>
              <span style={{ fontSize: "16px", color: "#94a3b8" }}>
                Deterministic LLM Cost Audit
              </span>
            </div>
          </div>

          <div
            style={{
              backgroundColor: "#064e3b",
              color: "#6ee7b7",
              padding: "10px 20px",
              borderRadius: "999px",
              fontSize: "18px",
              fontWeight: 600,
            }}
          >
            {report
              ? `${lineCount} workload${lineCount === 1 ? "" : "s"} audited`
              : "Public Cost Report"}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          <span
            style={{
              fontSize: "24px",
              color: "#94a3b8",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            Projected Annual Savings
          </span>
          <span
            style={{
              fontSize: "88px",
              fontWeight: 800,
              color: "#34d399",
              lineHeight: 1.05,
            }}
          >
            {report ? `${annualSavings}/yr` : "Audit Your LLM Spend"}
          </span>
        </div>

        <div style={{ display: "flex", gap: "24px" }}>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#1e293b",
              borderRadius: "16px",
              padding: "24px 28px",
            }}
          >
            <span style={{ fontSize: "18px", color: "#94a3b8" }}>
              Current Monthly Spend
            </span>
            <span
              style={{
                fontSize: "38px",
                fontWeight: 700,
                marginTop: "6px",
                color: "#f8fafc",
              }}
            >
              {currentMonthly}/mo
            </span>
          </div>
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              backgroundColor: "#064e3b",
              borderRadius: "16px",
              padding: "24px 28px",
            }}
          >
            <span style={{ fontSize: "18px", color: "#a7f3d0" }}>
              Optimised Monthly Spend
            </span>
            <span
              style={{
                fontSize: "38px",
                fontWeight: 700,
                marginTop: "6px",
                color: "#ffffff",
              }}
            >
              {optimisedMonthly}/mo
            </span>
          </div>
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
