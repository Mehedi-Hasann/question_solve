import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error("Error: DATABASE_URL is not set in environment or .env.local");
  process.exit(1);
}

const pool = new Pool({
  connectionString: databaseUrl,
  ssl: { rejectUnauthorized: false },
});

async function migrate() {
  const migrationDir = path.resolve(process.cwd(), "db/migrations");
  const migrationFiles = fs.readdirSync(migrationDir)
    .filter((file) => file.endsWith(".sql"))
    .sort();

  const client = await pool.connect();
  let transactionOpen = false;
  try {
    await client.query("BEGIN");
    transactionOpen = true;
    await client.query(`
      CREATE TABLE IF NOT EXISTS public.schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )
    `);

    const appliedRows = await client.query(`SELECT name FROM public.schema_migrations`);
    const applied = new Set(appliedRows.rows.map((row) => row.name));
    const baselineName = "001_initial_schema.sql";

    if (!applied.has(baselineName)) {
      const baselineTables = await client.query(
        `SELECT COUNT(*)::int AS count
         FROM information_schema.tables
         WHERE table_schema = 'public'
           AND table_name = ANY($1::text[])`,
        [[
          "auth_users",
          "auth_sessions",
          "profiles",
          "subjects",
          "questions",
          "exams",
          "exam_questions",
          "exam_answers",
        ]]
      );
      if (baselineTables.rows[0]?.count === 8) {
        await client.query(
          `INSERT INTO public.schema_migrations (name) VALUES ($1)`,
          [baselineName]
        );
        applied.add(baselineName);
      }
    }

    for (const file of migrationFiles) {
      if (applied.has(file)) continue;
      const sql = fs.readFileSync(path.join(migrationDir, file), "utf8");
      await client.query(sql);
      await client.query(`INSERT INTO public.schema_migrations (name) VALUES ($1)`, [file]);
      console.log(`Applied ${file}`);
    }

    await client.query("COMMIT");
    transactionOpen = false;
    const { rows } = await client.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name;
    `);
    console.log("Migration applied successfully. Tables in public schema:");
    for (const r of rows) {
      console.log(` - ${r.table_name}`);
    }
  } catch (error) {
    if (transactionOpen) await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
