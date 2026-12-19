import { randomBytes } from "node:crypto";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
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
 * the private lead record. Uses local tmp store when DATABASE_URL is not wired.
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
