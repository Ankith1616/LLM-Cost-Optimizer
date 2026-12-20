/**
 * Lightweight zero-dependency Neon Postgres SQL-over-HTTP client.
 * Uses Neon's proxy endpoint (`POST https://<host>/sql` with `Neon-Connection-String`).
 * Falls back cleanly when DATABASE_URL is unset (local dev & CI unit tests).
 */

export interface NeonQueryResult<T = Record<string, unknown>> {
  rows: T[];
}

let schemaInitializedForUrl: string | null = null;
let schemaPromise: Promise<void> | null = null;

export function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) return null;
  if (!url.startsWith("postgres://") && !url.startsWith("postgresql://")) {
    return null;
  }
  return url;
}

export async function neonQuery<T = Record<string, unknown>>(
  query: string,
  params: unknown[] = []
): Promise<NeonQueryResult<T>> {
  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is not configured");
  }

  const parsed = new URL(databaseUrl);
  const endpoint = `https://${parsed.hostname}/sql`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Neon-Connection-String": databaseUrl,
    },
    body: JSON.stringify({ query, params }),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => "");
    throw new Error(`Neon SQL error (${response.status}): ${errText.slice(0, 300)}`);
  }

  const data = (await response.json()) as { rows?: T[] };
  return { rows: Array.isArray(data.rows) ? data.rows : [] };
}

export async function ensureNeonSchema(): Promise<void> {
  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) return;
  if (schemaInitializedForUrl === databaseUrl) return;

  if (!schemaPromise) {
    schemaPromise = (async () => {
      await neonQuery(`
        CREATE TABLE IF NOT EXISTS tokencut_reports (
          id TEXT PRIMARY KEY,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          workload_json JSONB NOT NULL,
          summary_json JSONB NOT NULL
        );
      `);
      await neonQuery(`
        CREATE TABLE IF NOT EXISTS tokencut_leads (
          id TEXT PRIMARY KEY,
          report_id TEXT NOT NULL REFERENCES tokencut_reports(id) ON DELETE CASCADE,
          email TEXT NOT NULL,
          company_name TEXT,
          role TEXT,
          spend_band TEXT,
          alert_only BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await neonQuery(`
        CREATE TABLE IF NOT EXISTS tokencut_daily_spend (
          utc_date TEXT PRIMARY KEY,
          spent_usd DOUBLE PRECISION NOT NULL DEFAULT 0
        );
      `);
      await neonQuery(`
        CREATE TABLE IF NOT EXISTS tokencut_rate_limits (
          id SERIAL PRIMARY KEY,
          bucket_key TEXT NOT NULL,
          hit_at_ms BIGINT NOT NULL
        );
      `);
      await neonQuery(`
        CREATE INDEX IF NOT EXISTS idx_tokencut_rate_limits_bucket
        ON tokencut_rate_limits (bucket_key, hit_at_ms);
      `);
      schemaInitializedForUrl = databaseUrl;
    })().finally(() => {
      schemaPromise = null;
    });
  }

  await schemaPromise;
}
