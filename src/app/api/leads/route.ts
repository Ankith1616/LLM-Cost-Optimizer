import { NextResponse } from "next/server";
import {
  checkRateLimitPersistent,
  getClientIp,
  LEAD_RATE_LIMIT_MAX,
} from "@/lib/abuse-protection";
import { analyzeWorkload } from "@/lib/cost-engine";
import { sendReportEmail } from "@/lib/email";
import { saveReportAndLead } from "@/lib/report-store";
import { validateLeadCapture } from "@/lib/validation";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, error: "Request body must be valid JSON." },
      { status: 400 }
    );
  }

  const ip = getClientIp(request.headers);
  const rate = await checkRateLimitPersistent(`leads:${ip}`, LEAD_RATE_LIMIT_MAX);
  if (!rate.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: `Too many report saves from this IP. Try again in ${Math.ceil(
          rate.retryAfterSeconds / 60
        )} minute(s).`,
      },
      { status: 429 }
    );
  }

  const validated = validateLeadCapture(body);
  if (!validated.ok) {
    return NextResponse.json(
      { ok: false, error: validated.errors[0] || "Invalid submission." },
      { status: 400 }
    );
  }

  // Always compute summary deterministically on the server from validated workload inputs
  const summary = analyzeWorkload(validated.data.workload);
  const { report } = await saveReportAndLead(validated.data, summary);

  const origin =
    process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
    new URL(request.url).origin;
  const sharePath = `/r/${report.id}`;
  const reportUrl = `${origin}${sharePath}`;

  const emailResult = await sendReportEmail({
    to: validated.data.email,
    reportUrl,
    summary,
    alertOnly: Boolean(validated.data.alertOnly),
  });

  const message = emailResult.sent
    ? `Report saved and emailed to ${validated.data.email}.`
    : "Report saved! Your shareable public URL is ready below.";

  return NextResponse.json(
    {
      ok: true,
      reportId: report.id,
      sharePath,
      emailSent: emailResult.sent,
      message,
    },
    { status: 201 }
  );
}
