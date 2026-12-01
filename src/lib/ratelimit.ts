import "server-only";
import { headers } from "next/headers";
import { and, count, eq, gt, lt } from "drizzle-orm";
import { db, schema as s } from "@/db";

/**
 * Sliding-window limit per client IP, stored in the database so it holds across
 * all serverless instances (Vercel). Stops scripted abuse of public forms and logins.
 */
export async function clientIp(): Promise<string> {
  const h = await headers();
  // Vercel sets x-forwarded-for / x-real-ip itself; the first address is the client
  return (h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "local").trim().slice(0, 64);
}

/** true = allowed (and counted), false = over the limit */
export async function allow(bucket: string, max: number, windowMin: number): Promise<boolean> {
  const key = `${bucket}:${await clientIp()}`;
  const from = new Date(Date.now() - windowMin * 60_000);
  const [{ n }] = await db.select({ n: count() }).from(s.rateHits).where(and(eq(s.rateHits.key, key), gt(s.rateHits.at, from)));
  if (n >= max) return false;
  await db.insert(s.rateHits).values({ key });
  // keep the table small: now and then drop hits older than a day
  if (Math.random() < 0.02) await db.delete(s.rateHits).where(lt(s.rateHits.at, new Date(Date.now() - 864e5)));
  return true;
}
