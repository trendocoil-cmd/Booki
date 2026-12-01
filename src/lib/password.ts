import "server-only";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

const MAX_FAILS = 5;
const LOCK_MIN = 15;

export const hashPassword = (p: string) => bcrypt.hash(p, 11);

export function passwordProblem(p: string): "short" | null {
  return p.length < 8 ? "short" : null;
}

type U = { id: string; passwordHash: string | null; failedLogins: number; lockedUntil: Date | null };

/** Checks a password with lockout after repeated failures. */
export async function checkPassword(user: U, password: string): Promise<"ok" | "wrong" | { locked: number }> {
  if (user.lockedUntil && user.lockedUntil > new Date()) return { locked: Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000) };
  if (!user.passwordHash || !(await bcrypt.compare(password, user.passwordHash))) {
    const fails = user.failedLogins + 1;
    const lock = fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MIN * 60_000) : null;
    await db.update(s.users).set({ failedLogins: lock ? 0 : fails, lockedUntil: lock }).where(eq(s.users.id, user.id));
    return lock ? { locked: LOCK_MIN } : "wrong";
  }
  if (user.failedLogins || user.lockedUntil) await db.update(s.users).set({ failedLogins: 0, lockedUntil: null }).where(eq(s.users.id, user.id));
  return "ok";
}
