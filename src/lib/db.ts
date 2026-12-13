import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { getDatabaseUrl } from "@/lib/env";

declare global {
  var __mqbPool: Pool | undefined;
}

function normalizeConnectionString(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    // Avoid pg v8/v9 SSL mode alias deprecation warning by removing sslmode when we configure ssl explicitly
    parsed.searchParams.delete("sslmode");
    return parsed.toString();
  } catch {
    return rawUrl;
  }
}

function createPool(): Pool {
  const rawUrl = getDatabaseUrl();
  if (!rawUrl) {
    throw new Error("DATABASE_URL environment variable is not set.");
  }

  const isLocal = rawUrl.includes("localhost") || rawUrl.includes("127.0.0.1");
  const connectionString = isLocal ? rawUrl : normalizeConnectionString(rawUrl);

  return new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    ssl: isLocal ? false : { rejectUnauthorized: false },
  });
}

export function getPool(): Pool {
  if (!globalThis.__mqbPool) {
    globalThis.__mqbPool = createPool();
  }
  return globalThis.__mqbPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T[]> {
  const pool = getPool();
  const result = await pool.query<T>(text, params);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}
