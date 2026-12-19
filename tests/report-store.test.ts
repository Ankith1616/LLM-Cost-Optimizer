import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { analyzeWorkload } from "../src/lib/cost-engine";
import {
  getPublicReportById,
  resetReportStoreForTests,
  saveReportAndLead,
} from "../src/lib/report-store";
import type { LeadCaptureInput } from "../src/lib/types";

describe("Shareable report store & PII stripping", () => {
  it("strips email, companyName, and role from public reports", async () => {
    await resetReportStoreForTests();

    const lead: LeadCaptureInput = {
      email: "founder@secretstartup.io",
      companyName: "Secret Startup Inc.",
      role: "CTO",
      spendBand: "10k_to_50k",
      workload: [
        {
          id: "w1",
          label: "Support assistant",
          provider: "openai",
          modelId: "gpt-6.3-astra",
          requestsPerMonth: 50_000,
          avgInputTokens: 2_500,
          avgOutputTokens: 350,
          taskType: "chat",
          qualityRequirement: "good_enough",
          repeatedPrefixShare: 0.5,
          batchShare: 0,
        },
      ],
    };

    const summary = analyzeWorkload(lead.workload);
    const { report } = await saveReportAndLead(lead, summary);
    const fetched = await getPublicReportById(report.id);

    assert.ok(fetched);
    assert.equal(fetched.id, report.id);
    assert.equal(fetched.summary.lines.length, 1);

    const serialized = JSON.stringify(fetched);
    assert.equal(serialized.includes("founder@secretstartup.io"), false);
    assert.equal(serialized.includes("Secret Startup Inc."), false);
    assert.equal(serialized.includes("10k_to_50k"), false);
  });

  it("returns null for unknown report IDs", async () => {
    const missing = await getPublicReportById("nonexistent-report-id");
    assert.equal(missing, null);
  });
});
