import { and, asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireMember } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { addDays, formatDate, isValidDate, nowMinutesLocal, todayLocal, weekdayOf } from "@/lib/time";
import { CalendarView } from "./calendar-view";
import { bizName, svcName } from "@/lib/names";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { business, role, staffId: me } = await requireMember();
  const { locale } = await getDict();
  const sp = await searchParams;
  const today = todayLocal();
  const date = sp.date && isValidDate(sp.date) ? sp.date : today;
  const weekday = weekdayOf(date);

  const [staff, appts, services, waiting] = await Promise.all([
    db.query.staff.findMany({
      where: and(eq(s.staff.businessId, business.id), eq(s.staff.active, true), me ? eq(s.staff.id, me) : undefined),
      with: { hours: { where: eq(s.workingHours.weekday, weekday) }, timeOff: { where: eq(s.timeOff.date, date) } },
      orderBy: [asc(s.staff.sortOrder), asc(s.staff.createdAt)],
    }),
    db.query.appointments.findMany({
      where: and(eq(s.appointments.businessId, business.id), eq(s.appointments.date, date), me ? eq(s.appointments.staffId, me) : undefined),
      with: { client: true, service: true },
      orderBy: [asc(s.appointments.startMin)],
    }),
    db.query.services.findMany({
      where: and(eq(s.services.businessId, business.id), eq(s.services.active, true)),
      orderBy: [asc(s.services.sortOrder), asc(s.services.createdAt)],
    }),
    role === "staff" ? Promise.resolve([]) : db.query.waitlist.findMany({ where: and(eq(s.waitlist.businessId, business.id), eq(s.waitlist.date, date), eq(s.waitlist.status, "waiting")), orderBy: [asc(s.waitlist.createdAt)] }),
  ]);
  const allServices = await db.query.services.findMany({ where: eq(s.services.businessId, business.id), columns: { id: true, name: true, nameHe: true } });
  const nameOf = new Map(allServices.map((x) => [x.id, svcName(x, locale)]));

  return (
    <CalendarView
      locale={locale}
      role={role}
      bizNames={{ ar: bizName(business, "ar"), he: bizName(business, "he") }}
      date={date}
      today={today}
      prev={addDays(date, -1)}
      next={addDays(date, 1)}
      title={formatDate(date, locale)}
      nowMin={date === today ? nowMinutesLocal() : null}
      staff={staff.map((m) => ({ id: m.id, name: m.name, color: m.color, hours: m.timeOff.length ? null : m.hours[0] ? { startMin: m.hours[0].startMin, endMin: m.hours[0].endMin, breakStartMin: m.hours[0].breakStartMin, breakEndMin: m.hours[0].breakEndMin } : null }))}
      waitlist={waiting.map((w) => ({ id: w.id, name: w.name, phone: w.phone, part: w.part, notified: !!w.notifiedAt, services: w.serviceIds.split(",").map((id) => nameOf.get(id) ?? "").filter(Boolean).join(" + ") }))}
      services={services.map((x) => ({ id: x.id, name: svcName(x, locale), durationMin: x.durationMin, price: x.price }))}
      appts={appts.map((a) => ({
        id: a.id, staffId: a.staffId, startMin: a.startMin, endMin: a.endMin, status: a.status, source: a.source, note: a.note, price: a.price, confirmed: !!a.confirmedAt, reminded: !!a.reminderSentAt,
        client: { name: a.client.name, phone: a.client.phone, locale: a.client.locale }, service: svcName(a.service, locale),
      }))}
    />
  );
}
