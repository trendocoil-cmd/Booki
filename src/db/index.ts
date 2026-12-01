import "server-only";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

/**
 * Production: DATABASE_URL=postgres://… (Supabase: use the "Transaction pooler" URL, port 6543).
 * Local development without a server: an embedded Postgres (PGlite) stored in ./.data/pglite.
 */
type DB = NodePgDatabase<typeof schema>;
const g = globalThis as unknown as { __db?: DB };

function create(): DB {
  const url = process.env.DATABASE_URL;
  if (url?.startsWith("postgres")) {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const { Pool } = require("pg");
    const { drizzle } = require("drizzle-orm/node-postgres");
    /* eslint-enable */
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const pool = new Pool({
      connectionString: url.replace(/[?&]sslmode=[^&]*/g, ""),
      // Supabase/Neon require TLS. With DATABASE_CA (the provider's CA certificate, PEM) the server is
      // fully verified; without it the connection is still encrypted.
      ssl: local ? false : process.env.DATABASE_CA ? { ca: process.env.DATABASE_CA.replace(/\\n/g, "\n") } : { rejectUnauthorized: false },
      max: Number(process.env.DATABASE_POOL_MAX ?? 3), // serverless: few connections per instance; the pooler does the rest
      idleTimeoutMillis: 10_000,
    });
    return drizzle(pool, { schema });
  }
  if (process.env.NODE_ENV === "production" && process.env.VERCEL) {
    throw new Error("DATABASE_URL is missing. Set it in Vercel → Settings → Environment Variables (Supabase → Connect → Transaction pooler).");
  }
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { PGlite } = require("@electric-sql/pglite");
  const { drizzle } = require("drizzle-orm/pglite");
  /* eslint-enable */
  return drizzle(new PGlite(process.env.PGLITE_DIR ?? "./.data/pglite"), { schema });
}

export const db: DB = g.__db ?? (g.__db = create());
export { schema };
