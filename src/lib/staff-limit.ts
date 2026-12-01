import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { staffLimit } from "./plans";

/**
 * Keeps the number of active staff within the plan: when a plan goes down,
 * the staff beyond the limit (last in the team order) are paused. Returns how many were paused.
 */
export async function enforceStaffLimit(businessId: string): Promise<number> {
  const b = await db.query.businesses.findFirst({ where: eq(s.businesses.id, businessId), columns: { plan: true, extraStaff: true } });
  if (!b) return 0;
  const limit = staffLimit(b);
  if (!Number.isFinite(limit)) return 0;
  const active = await db.query.staff.findMany({
    where: and(eq(s.staff.businessId, businessId), eq(s.staff.active, true)),
    columns: { id: true }, orderBy: [asc(s.staff.sortOrder), asc(s.staff.createdAt)],
  });
  const extra = active.slice(limit).map((m) => m.id);
  if (extra.length) await db.update(s.staff).set({ active: false }).where(inArray(s.staff.id, extra));
  return extra.length;
}

/** Only the first `limit` staff of a team count as bookable (guards against any over-limit data). */
export function withinLimit<T>(team: T[], b: { plan: string; extraStaff: number }): T[] {
  const limit = staffLimit(b);
  return Number.isFinite(limit) ? team.slice(0, limit) : team;
}
