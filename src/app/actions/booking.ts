"use server";
import { and, count, eq, gt, gte, lt, ne, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { availableRange, availableSlots, loadServices } from "@/lib/slots";
import { normalizePhone } from "@/lib/phone";
import { addDays, isValidDate, todayLocal } from "@/lib/time";
import { DICTS, isLocale } from "@/lib/i18n";
import { upsertClient } from "@/lib/clients";
import { getUser } from "@/lib/auth";
import { acceptsBookings, hasProFeatures } from "@/lib/plans";
import { closeWaitlistFor } from "@/lib/waitlist";
import { isPart, type Part } from "@/lib/parts";
import { allow } from "@/lib/ratelimit";
import { newToken, sendBookingConfirmation } from "@/lib/notify";

/** upcoming online bookings one phone may hold at one business (per service in the request) */
const MAX_UPCOMING = 3;

const publicBusiness = async (slug: string) => {
  const b = await db.query.businesses.findFirst({ where: eq(s.businesses.slug, String(slug)), columns: { id: true, status: true, trialEndsAt: true, paidUntil: true, plan: true } });
  return b && acceptsBookings(b) ? b : null;
};
const ids = (x: unknown) => (Array.isArray(x) ? x.map(String).slice(0, 5) : []);

/** Dates in a month (YYYY-MM) that have at least one free time. */
export async function getMonth(slug: string, serviceIds: string[], staffId: string | null, month: string): Promise<string[]> {
  const b = await publicBusiness(slug);
  if (!b || !/^\d{4}-\d{2}$/.test(month)) return [];
  const from = `${month}-01`;
  const d = new Date(from + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0);
  const to = d.toISOString().slice(0, 10);
  const range = await availableRange({ businessId: b.id, serviceIds: ids(serviceIds), staffId: staffId ? String(staffId) : null, from, to });
  return [...range.keys()];
}

export async function getDaySlots(slug: string, serviceIds: string[], staffId: string | null, date: string): Promise<number[]> {
  const b = await publicBusiness(slug);
  if (!b || !isValidDate(date)) return [];
  return (await availableSlots({ businessId: b.id, serviceIds: ids(serviceIds), staffId: staffId ? String(staffId) : null, date })).map((x) => x.startMin);
}

/** Dates with at least one free time, for `days` days starting at `from`. */
export async function getDays(slug: string, serviceIds: string[], staffId: string | null, from: string, days: number): Promise<string[]> {
  const b = await publicBusiness(slug);
  if (!b || !isValidDate(from)) return [];
  const range = await availableRange({ businessId: b.id, serviceIds: ids(serviceIds), staffId: staffId ? String(staffId) : null, from, to: addDays(from, Math.min(Math.max(1, Number(days) || 1), 62) - 1) });
  return [...range.keys()];
}

/** The very first free time in the next 60 days. */
export async function getEarliest(slug: string, serviceIds: string[], staffId: string | null): Promise<{ date: string; startMin: number } | null> {
  const b = await publicBusiness(slug);
  if (!b) return null;
  const today = todayLocal();
  for (let from = today; from <= addDays(today, 59); from = addDays(from, 15)) {
    const range = await availableRange({ businessId: b.id, serviceIds: ids(serviceIds), staffId: staffId ? String(staffId) : null, from, to: addDays(from, 14) });
    const first = [...range.entries()][0];
    if (first) return { date: first[0], startMin: first[1][0].startMin };
  }
  return null;
}

export type BookResult = { ok: true; staffName: string; endMin: number; ticket: string } | { ok: false; error: string; field?: "phone" | "name" | "slot" };

export async function book(input: { slug: string; locale: string; serviceIds: string[]; staffId: string | null; date: string; startMin: number; name?: string; phone?: string; note?: string }): Promise<BookResult> {
  const t = DICTS[isLocale(input.locale) ? input.locale : "ar"];
  const b = await publicBusiness(input.slug);
  if (!b) return { ok: false, error: t.closedPage };

  // Signed-in customers book with their verified phone; guests type theirs.
  const user = await getUser();
  const name = String(user?.name ?? input.name ?? "").trim().slice(0, 80);
  const phone = user?.phone ?? normalizePhone(String(input.phone ?? ""));
  if (name.length < 2) return { ok: false, error: t.required, field: "name" };
  if (!phone) return { ok: false, error: t.invalidPhone, field: "phone" };
  const startMin = Number(input.startMin);
  if (!isValidDate(input.date) || !Number.isInteger(startMin)) return { ok: false, error: t.slotTaken, field: "slot" };

  const serviceIds = ids(input.serviceIds);
  const svc = await loadServices(b.id, serviceIds);
  if (!svc) return { ok: false, error: t.slotTaken, field: "slot" };

  // anti-spam: one client can't fill a calendar with fake bookings
  if (!(await allow("book", 8, 60))) return { ok: false, error: t.tooManyBookings };
  const upcoming = await db.select({ n: count() }).from(s.appointments).innerJoin(s.clients, eq(s.clients.id, s.appointments.clientId))
    .where(and(eq(s.appointments.businessId, b.id), eq(s.clients.phone, phone), ne(s.appointments.status, "cancelled"), gte(s.appointments.date, todayLocal()), eq(s.appointments.source, "online")));
  if ((upcoming[0]?.n ?? 0) >= MAX_UPCOMING * Math.max(1, serviceIds.length)) return { ok: false, error: t.tooManyBookings };

  const slot = (await availableSlots({ businessId: b.id, serviceIds, date: input.date, staffId: input.staffId ? String(input.staffId) : null })).find((x) => x.startMin === startMin);
  if (!slot) return { ok: false, error: t.slotTaken, field: "slot" };

  // The requested staff member, or the least busy of those free at that time.
  let staffId = input.staffId ? String(input.staffId) : null;
  if (!staffId || !slot.staffIds.includes(staffId)) {
    const loads = await Promise.all(slot.staffIds.map(async (id) => {
      const [{ n }] = await db.select({ n: count() }).from(s.appointments).where(and(eq(s.appointments.staffId, id), eq(s.appointments.date, input.date), ne(s.appointments.status, "cancelled")));
      return [id, n] as const;
    }));
    staffId = loads.sort((x, y) => x[1] - y[1])[0][0];
  }

  const client = await upsertClient(b.id, name, phone, input.locale);
  const groupId = crypto.randomUUID();
  const confirmToken = newToken();
  const note = String(input.note ?? "").trim().slice(0, 500);
  let at = startMin;
  const rows = svc.services.map((sv, i) => {
    const row = { businessId: b.id, staffId: staffId!, serviceId: sv.id, clientId: client.id, date: input.date, startMin: at, endMin: at + sv.durationMin, price: sv.price, source: "online", note: i === 0 ? note : "", groupId, confirmToken };
    at += sv.durationMin;
    return row;
  });
  // Two people pressing "book" on the same slot at once: lock this staff member's day,
  // re-check for an overlap inside the lock, and only then insert.
  const taken: string | null = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${staffId + "|" + input.date}))`);
    const clash = await tx.query.appointments.findFirst({
      where: and(eq(s.appointments.staffId, staffId!), eq(s.appointments.date, input.date), ne(s.appointments.status, "cancelled"), lt(s.appointments.startMin, at), gt(s.appointments.endMin, startMin)),
      columns: { id: true },
    });
    if (clash) return null;
    const [first] = await tx.insert(s.appointments).values(rows).returning({ id: s.appointments.id });
    return first.id;
  });
  if (!taken) return { ok: false, error: t.slotTaken, field: "slot" };
  await sendBookingConfirmation(taken).catch((e) => console.error("[booking message]", e));
  await closeWaitlistFor(b.id, phone, input.date);
  const m = await db.query.staff.findFirst({ where: eq(s.staff.id, staffId), columns: { name: true } });
  return { ok: true, staffName: m?.name ?? "", endMin: at, ticket: groupId.replace(/-/g, "").slice(0, 4).toUpperCase() };
}

/** Join the waitlist for a day and part of day. Guests give name + phone; signed-in users use their account. */
export async function joinWaitlist(input: { slug: string; locale: string; serviceIds: string[]; staffId: string | null; date: string; part: string; name?: string; phone?: string }):
  Promise<{ ok: true; already?: boolean } | { ok: false; error: string; field?: "name" | "phone" }> {
  const t = DICTS[isLocale(input.locale) ? input.locale : "ar"];
  const b = await publicBusiness(input.slug);
  if (!b) return { ok: false, error: t.closedPage };
  if (!hasProFeatures(b)) return { ok: false, error: t.closedPage }; // waiting list: Pro/Business only
  const user = await getUser();
  const name = String(user?.name ?? input.name ?? "").trim().slice(0, 80);
  const phone = user?.phone ?? normalizePhone(String(input.phone ?? ""));
  if (name.length < 2) return { ok: false, error: t.required, field: "name" };
  if (!phone) return { ok: false, error: t.invalidPhone, field: "phone" };
  if (!isValidDate(input.date) || input.date < todayLocal() || !isPart(String(input.part))) return { ok: false, error: t.required };
  const serviceIds = ids(input.serviceIds);
  if (!(await loadServices(b.id, serviceIds))) return { ok: false, error: t.required };

  if (!(await allow("waitlist", 10, 60))) return { ok: false, error: t.tooManyBookings };
  const dup = await db.query.waitlist.findFirst({ where: and(eq(s.waitlist.businessId, b.id), eq(s.waitlist.phone, phone), eq(s.waitlist.date, input.date), eq(s.waitlist.part, input.part), eq(s.waitlist.status, "waiting")), columns: { id: true } });
  if (dup) return { ok: true, already: true };
  await db.insert(s.waitlist).values({ businessId: b.id, name, phone, serviceIds: serviceIds.join(","), staffId: input.staffId ? String(input.staffId) : null, date: input.date, part: input.part as Part, locale: isLocale(input.locale) ? input.locale : "ar" });
  return { ok: true };
}
