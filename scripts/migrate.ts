// Applies SQL migrations in ./drizzle to the database (PGlite locally, Postgres in production).
import * as schema from "../src/db/schema";

async function main() {
  const url = process.env.DATABASE_URL;
  if (url?.startsWith("postgres")) {
    const { Pool } = await import("pg");
    const { drizzle } = await import("drizzle-orm/node-postgres");
    const { migrate } = await import("drizzle-orm/node-postgres/migrator");
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    const pool = new Pool({ connectionString: url.replace(/[?&]sslmode=[^&]*/g, ""), ssl: local ? false : process.env.DATABASE_CA ? { ca: process.env.DATABASE_CA } : { rejectUnauthorized: false } });
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: "./drizzle" });
    await db.$client.end();
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const client = new PGlite(process.env.PGLITE_DIR ?? "./.data/pglite");
    await migrate(drizzle(client, { schema }), { migrationsFolder: "./drizzle" });
    await client.close();
  }
  console.log("migrations applied");
}
main();
