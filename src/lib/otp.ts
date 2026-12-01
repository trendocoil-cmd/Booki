import "server-only";
import { createHash, randomInt } from "node:crypto";
import { and, desc, eq, gt } from "drizzle-orm";
import { db, schema as s } from "@/db";

const TTL_MIN = 10;
const MAX_ATTEMPTS = 5;
const MAX_PER_HOUR = 5;
export const RESEND_SECONDS = 45;

function otpSecret() {
  const v = process.env.OTP_SECRET;
  if (v && v.length >= 16) return v;
  if (process.env.NODE_ENV === "production" && process.env.BOOKI_DEMO !== "1") throw new Error("OTP_SECRET (16+ random characters) must be set in production");
  return "booki-dev-only";
}
const hash = (phone: string, code: string) => createHash("sha256").update(`${phone}:${code}:${otpSecret()}`).digest("hex");

export type IssueResult = { ok: true; code: string } | { ok: false; reason: "too_many" | "wait"; waitSec?: number };

export async function issueCode(phone: string): Promise<IssueResult> {
  const hourAgo = new Date(Date.now() - 3600_000);
  const recent = await db.query.otpCodes.findMany({ where: and(eq(s.otpCodes.phone, phone), gt(s.otpCodes.createdAt, hourAgo)), orderBy: [desc(s.otpCodes.createdAt)] });
  if (recent.length >= MAX_PER_HOUR) return { ok: false, reason: "too_many" };
  if (recent[0]) {
    const since = (Date.now() - recent[0].createdAt.getTime()) / 1000;
    if (since < RESEND_SECONDS) return { ok: false, reason: "wait", waitSec: Math.ceil(RESEND_SECONDS - since) };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.insert(s.otpCodes).values({ phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + TTL_MIN * 60_000) });
  return { ok: true, code };
}

/** Checks the latest code for this phone. `consume` deletes it on success. */
export async function checkCode(phone: string, code: string, consume: boolean): Promise<"ok" | "wrong" | "expired"> {
  const row = await db.query.otpCodes.findFirst({ where: eq(s.otpCodes.phone, phone), orderBy: [desc(s.otpCodes.createdAt)] });
  if (!row || row.expiresAt < new Date() || row.attempts >= MAX_ATTEMPTS) return "expired";
  if (row.codeHash !== hash(phone, code.trim())) {
    await db.update(s.otpCodes).set({ attempts: row.attempts + 1 }).where(eq(s.otpCodes.id, row.id));
    return "wrong";
  }
  if (consume) await db.delete(s.otpCodes).where(eq(s.otpCodes.phone, phone));
  return "ok";
}
