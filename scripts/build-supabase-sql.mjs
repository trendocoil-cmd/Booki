// Builds supabase/schema.sql from the drizzle migrations: run it once in Supabase → SQL Editor.
// Re-run this script whenever a new migration is added:  npm run db:sql
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";

const journal = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8"));
const parts = [];
const tables = new Set();
const records = [];
for (const e of journal.entries) {
  const sql = readFileSync(`drizzle/${e.tag}.sql`, "utf8");
  for (const m of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?"(\w+)"/g)) tables.add(m[1]);
  parts.push(`-- ── ${e.tag} ──\n` + sql.split("--> statement-breakpoint").map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/;?\s*$/, ";")).join("\n"));
  records.push(`('${createHash("sha256").update(sql).digest("hex")}', ${e.when})`);
}

const out = `-- Booki — database schema for Supabase (Postgres)
-- Generated from drizzle/*.sql by scripts/build-supabase-sql.mjs. Do not edit by hand.
-- Run ONCE on an empty project: Supabase → SQL Editor → New query → paste → Run.

BEGIN;

${parts.join("\n\n")}

-- ── security: block Supabase's public Data API ────────────────────────────
-- The app talks to Postgres directly (server side). Supabase also exposes every table in
-- "public" through its REST/GraphQL API; with RLS on and no policies, that API returns nothing.
${[...tables].map((t) => `ALTER TABLE "${t}" ENABLE ROW LEVEL SECURITY;`).join("\n")}
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;

-- ── migration bookkeeping, so "npm run db:migrate" only applies newer migrations later ──
CREATE SCHEMA IF NOT EXISTS drizzle;
CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (id SERIAL PRIMARY KEY, hash text NOT NULL, created_at bigint);
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES
${records.join(",\n")};

COMMIT;
`;
writeFileSync("supabase/schema.sql", out);
console.log(`supabase/schema.sql: ${journal.entries.length} migrations, ${tables.size} tables`);
