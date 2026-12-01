import "server-only";
import { and, asc, eq, gte, inArray, lte, ne } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { addDays, isValidDate, nowMinutesLocal, todayLocal, weekdayOf } from "./time";
import { packedStarts } from "./packing";
import { acceptsBookings } from "./plans";
import { withinLimit } from "./staff-limit";

export type Slot = { startMin: number; staffIds: string[] };

const LEAD_MIN = 15; // a slot must start at least this many minutes from now

/** Total duration of the chosen services and the staff allowed to do all of them (null = anyone). */
async function loadServices(businessId: string, serviceIds: string[]) {
  const rows = await db.query.services.findMany({
    where: and(inArray(s.services.id, serviceIds), eq(s.services.businessId, businessId), eq(s.services.active, true)),
    with: { staff: true },
  });
  if (!rows.length || rows.length !== new Set(serviceIds).size) return null;
  const restricted = rows.filter((r) => r.staff.length).map((r) => r.staff.map((x) => x.staffId));
  const allowed: Set<string> | null = restricted.length
    ? new Set(restricted.reduce((acc, list) => acc.filter((x) => list.includes(x))))
    : null;
  // keep the order the customer picked
  const ordered = serviceIds.map((id) => rows.find((r) => r.id === id)!).filter(Boolean);
  return { services: ordered, duration: rows.reduce((n, r) => n + r.durationMin, 0), allowed };
}

/**
 * Free start times for every date in [from, to] for the chosen services.
 * Loads everything in a handful of queries, then computes in memory.
 */
export async function availableRange(opts: { businessId: string; serviceIds: string[]; from: string; to: string; staffId?: string | null }): Promise<Map<string, Slot[]>> {
  const out = new Map<string, Slot[]>();
  const { businessId, staffId } = opts;
  const today = todayLocal();
  const from = opts.from < today ? today : opts.from;
  if (!isValidDate(from) || !isValidDate(opts.to) || from > opts.to || !opts.serviceIds.length) return out;

  const [business, svc] = await Promise.all([
    db.query.businesses.findFirst({ where: eq(s.businesses.id, businessId), columns: { slotStep: true, status: true, trialEndsAt: true, paidUntil: true, plan: true, extraStaff: true } }),
    loadServices(businessId, opts.serviceIds),
  ]);
  if (!business || !acceptsBookings(business) || !svc) return out;

  const bookable = new Set(withinLimit(await db.query.staff.findMany({
    where: and(eq(s.staff.businessId, businessId), eq(s.staff.active, true)), columns: { id: true }, orderBy: [asc(s.staff.sortOrder), asc(s.staff.createdAt)],
  }), business).map((m) => m.id));
  const team = await db.query.staff.findMany({
    where: and(eq(s.staff.businessId, businessId), eq(s.staff.active, true), staffId ? eq(s.staff.id, staffId) : undefined),
    with: {
      hours: true,
      timeOff: { where: and(gte(s.timeOff.date, from), lte(s.timeOff.date, opts.to)) },
      appointments: {
        where: and(gte(s.appointments.date, from), lte(s.appointments.date, opts.to), ne(s.appointments.status, "cancelled")),
        columns: { date: true, startMin: true, endMin: true },
      },
    },
    orderBy: [asc(s.staff.sortOrder)],
  });
  const eligible = team.filter((m) => bookable.has(m.id) && (!svc.allowed || svc.allowed.has(m.id)));
  const nowMin = nowMinutesLocal();

  for (let d = from; d <= opts.to; d = addDays(d, 1)) {
    const wd = weekdayOf(d);
    const minStart = d === today ? nowMin + LEAD_MIN : 0;
    const bySlot = new Map<number, string[]>();
    for (const m of eligible) {
      if (m.timeOff.some((x) => x.date === d)) continue;
      const busy = m.appointments.filter((a) => a.date === d);
      for (const h of m.hours.filter((x) => x.weekday === wd)) {
        const blocked = h.breakStartMin != null && h.breakEndMin != null ? [...busy, { startMin: h.breakStartMin, endMin: h.breakEndMin }] : busy;
        for (const start of packedStarts(h.startMin, h.endMin, blocked, svc.duration, business.slotStep)) {
          if (start < minStart) continue;
          bySlot.set(start, [...(bySlot.get(start) ?? []), m.id]);
        }
      }
    }
    if (bySlot.size) out.set(d, [...bySlot.entries()].sort((a, b) => a[0] - b[0]).map(([startMin, staffIds]) => ({ startMin, staffIds })));
  }
  return out;
}

export async function availableSlots(opts: { businessId: string; serviceIds: string[]; date: string; staffId?: string | null }): Promise<Slot[]> {
  return (await availableRange({ ...opts, from: opts.date, to: opts.date })).get(opts.date) ?? [];
}

export { loadServices };
