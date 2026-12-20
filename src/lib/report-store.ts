import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ensureNeonSchema, getDatabaseUrl, neonQuery } from "./neon-sql";
import type {
  LeadCaptureInput,
  SpendBand,
  WorkloadCostSummary,
  WorkloadLineInput,
} from "./types";

export interface PublicReport {
  id: string;
  createdAt: string;
  workload: WorkloadLineInput[];
  summary: WorkloadCostSummary;
}

export interface StoredLeadRecord {
  id: string;
  reportId: string;
  email: string;
  companyName?: string;
  role?: string;
  spendBand?: SpendBand;
  alertOnly: boolean;
  createdAt: string;
}

interface StoreFileShape {
  reports: Record<string, PublicReport>;
  leads: StoredLeadRecord[];
}

const STORE_PATH = path.join(os.tmpdir(), "tokencut-dev-store.json");
const memoryReports = new Map<string, PublicReport>();
const memoryLeads: StoredLeadRecord[] = [];

function generateReportId(): string {
  return randomBytes(6).toString("base64url");
}

async function readLocalStore(): Promise<StoreFileShape> {
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreFileShape>;
    return {
      reports: parsed.reports ?? {},
      leads: Array.isArray(parsed.leads) ? parsed.leads : [],
    };
  } catch {
    return { reports: {}, leads: [] };
  }
}

async function writeLocalStore(data: StoreFileShape): Promise<void> {
  try {
    await fs.writeFile(STORE_PATH, JSON.stringify(data), "utf8");
  } catch {
    // Fall back to in-memory storage if filesystem is read-only
  }
}

/**
 * Persists a public report (strictly free of email/company PII) alongside
 * the private lead record. Uses Neon Postgres when DATABASE_URL is configured,
 * and falls back cleanly to local tmp/memory storage in dev or CI tests.
 */
export async function saveReportAndLead(
  lead: LeadCaptureInput,
  summary: WorkloadCostSummary
): Promise<{ report: PublicReport; leadRecord: StoredLeadRecord }> {
  const reportId = generateReportId();
  const createdAt = new Date().toISOString();

  const report: PublicReport = {
    id: reportId,
    createdAt,
    workload: lead.workload,
    summary,
  };

  const leadRecord: StoredLeadRecord = {
    id: generateReportId(),
    reportId,
    email: lead.email,
    companyName: lead.companyName,
    role: lead.role,
    spendBand: lead.spendBand,
    alertOnly: Boolean(lead.alertOnly),
    createdAt,
  };

  if (getDatabaseUrl()) {
    await ensureNeonSchema();
    await neonQuery(
      `INSERT INTO tokencut_reports (id, created_at, workload_json, summary_json)
       VALUES ($1, $2, $3::jsonb, $4::jsonb)`,
      [
        report.id,
        report.createdAt,
        JSON.stringify(report.workload),
        JSON.stringify(report.summary),
      ]
    );
    await neonQuery(
      `INSERT INTO tokencut_leads (id, report_id, email, company_name, role, spend_band, alert_only, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        leadRecord.id,
        leadRecord.reportId,
        leadRecord.email,
        leadRecord.companyName ?? null,
        leadRecord.role ?? null,
        leadRecord.spendBand ?? null,
        leadRecord.alertOnly,
        leadRecord.createdAt,
      ]
    );
    return { report, leadRecord };
  }

  memoryReports.set(report.id, report);
  memoryLeads.push(leadRecord);

  const disk = await readLocalStore();
  disk.reports[report.id] = report;
  disk.leads.push(leadRecord);
  await writeLocalStore(disk);

  return { report, leadRecord };
}

/**
 * Retrieves the public shareable report by ID. Email, company name, and role
 * are intentionally never stored on PublicReport or returned here.
 */
export async function getPublicReportById(
  id: string
): Promise<PublicReport | null> {
  const cleanId = id.trim();
  if (!cleanId || cleanId.length > 32) {
    return null;
  }

  if (getDatabaseUrl()) {
    await ensureNeonSchema();
    const res = await neonQuery<{
      id: string;
      created_at: string;
      workload_json: WorkloadLineInput[] | string;
      summary_json: WorkloadCostSummary | string;
    }>(
      `SELECT id, created_at, workload_json, summary_json
       FROM tokencut_reports
       WHERE id = $1
       LIMIT 1`,
      [cleanId]
    );

    const row = res.rows[0];
    if (!row) return null;

    const workload =
      typeof row.workload_json === "string"
        ? (JSON.parse(row.workload_json) as WorkloadLineInput[])
        : row.workload_json;
    const summary =
      typeof row.summary_json === "string"
        ? (JSON.parse(row.summary_json) as WorkloadCostSummary)
        : row.summary_json;

    return {
      id: row.id,
      createdAt:
        typeof row.created_at === "string"
          ? row.created_at
          : new Date(row.created_at).toISOString(),
      workload,
      summary,
    };
  }

  const fromMem = memoryReports.get(cleanId);
  if (fromMem) {
    return fromMem;
  }

  const disk = await readLocalStore();
  const fromDisk = disk.reports[cleanId];
  if (fromDisk) {
    memoryReports.set(cleanId, fromDisk);
    return fromDisk;
  }

  return null;
}

export async function resetReportStoreForTests(): Promise<void> {
  memoryReports.clear();
  memoryLeads.length = 0;
  try {
    await fs.unlink(STORE_PATH);
  } catch {
    // Ignore when file does not exist
  }
}
