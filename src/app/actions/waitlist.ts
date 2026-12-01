"use server";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

export async function leaveWaitlist(token: string) {
  if (!/^[a-f0-9]{32}$/.test(String(token))) return false;
  await db.update(s.waitlist).set({ status: "removed" }).where(and(eq(s.waitlist.token, String(token)), eq(s.waitlist.status, "waiting")));
  return true;
}
