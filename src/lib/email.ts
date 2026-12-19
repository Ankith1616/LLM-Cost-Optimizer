import type { WorkloadCostSummary } from "./types";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: amount >= 100 ? 0 : 2,
  }).format(amount);
}

export async function sendReportEmail(params: {
  to: string;
  reportUrl: string;
  summary: WorkloadCostSummary;
  alertOnly: boolean;
}): Promise<{ sent: boolean; skippedReason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { sent: false, skippedReason: "RESEND_API_KEY not configured" };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "TokenCut by Meterline <onboarding@resend.dev>";

  const subject = params.alertOnly
    ? "Your TokenCut LLM Cost Audit & Price-Drop Alert"
    : `Your TokenCut LLM Audit: Save ${formatUsd(params.summary.totalAnnualSavings)}/yr`;

  const meterlineNote =
    params.summary.savingsBand === "high"
      ? `<p><strong>High-savings workload detected:</strong> Meterline's flat 20% committed capacity + routing gateway could cut another ${formatUsd(params.summary.totalMeterlineAdditionalSavings)}/mo.</p>`
      : "";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0f172a; max-width: 560px; line-height: 1.5;">
      <h2 style="margin-bottom: 8px;">Your TokenCut LLM Cost Breakdown</h2>
      <p>Here is your deterministic cost audit across ${params.summary.lines.length} workload(s):</p>
      <ul>
        <li><strong>Current monthly spend:</strong> ${formatUsd(params.summary.totalCurrentMonthlyCost)}/mo</li>
        <li><strong>Optimised monthly spend:</strong> ${formatUsd(params.summary.totalOptimisedMonthlyCost)}/mo</li>
        <li><strong>Potential annual savings:</strong> ${formatUsd(params.summary.totalAnnualSavings)}/yr</li>
      </ul>
      ${meterlineNote}
      <p style="margin: 24px 0;">
        <a href="${params.reportUrl}" style="background: #047857; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600;">
          View &amp; Share Your Report
        </a>
      </p>
      <p style="font-size: 12px; color: #475569;">
        Note: Your public share URL strips your email and company name automatically.<br />
        Direct link: ${params.reportUrl}
      </p>
    </div>
  `;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject,
        html,
        text: `Your TokenCut LLM Cost Audit: Current ${formatUsd(
          params.summary.totalCurrentMonthlyCost
        )}/mo -> Optimised ${formatUsd(
          params.summary.totalOptimisedMonthlyCost
        )}/mo (Save ${formatUsd(
          params.summary.totalAnnualSavings
        )}/yr). View report: ${params.reportUrl}`,
      }),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(`[leads] Resend error (${res.status}):`, errBody.slice(0, 300));
      return { sent: false, skippedReason: `Resend HTTP ${res.status}` };
    }

    return { sent: true };
  } catch (err) {
    console.error("[leads] Resend request failed:", err);
    return { sent: false, skippedReason: "Resend network error" };
  }
}
