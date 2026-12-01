"use server";
import { revalidatePath } from "next/cache";
import { and, eq, ilike, inArray, or } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/auth";
import { nowMinutesLocal, todayLocal } from "@/lib/time";
import { notifyWaitlist } from "@/lib/waitlist";
import { getLocale } from "@/lib/locale";
import { bizCity, bizName } from "@/lib/names";

const CANCEL_CUTOFF_MIN = 120;

export async function searchBusinesses(q: string) {
  const term = String(q).trim().slice(0, 60);
  if (term.length < 2) return [];
  const like = `%${term.replace(/[\\%_]/g, (m) => "\\" + m)}%`;
  const rows = await db.select({ slug: s.businesses.slug, name: s.businesses.name, nameHe: s.businesses.nameHe, city: s.businesses.city, cityHe: s.businesses.cityHe, logo: s.businesses.logo, color: s.businesses.color })
    .from(s.businesses)
    .where(and(eq(s.businesses.status, "active"), or(ilike(s.businesses.name, like), ilike(s.businesses.nameHe, like), ilike(s.businesses.city, like), ilike(s.businesses.cityHe, like), ilike(s.businesses.slug, like))))
    .limit(8);
  const lang = (await getLocale());
  return rows.map((r) => ({ ...r, name: bizName(r, lang), city: bizCity(r, lang) }));
}

/** Customer cancels their own booking (all services booked together). */
export async function cancelMyBooking(appointmentId: string): Promise<{ ok: boolean; reason?: "late" }> {
  const user = await getUser();
  if (!user) return { ok: false };
  const appt = await db.query.appointments.findFirst({ where: eq(s.appointments.id, String(appointmentId)), with: { client: true } });
  if (!appt || appt.client.phone !== user.phone || appt.status === "cancelled") return { ok: false };
  const today = todayLocal();
  const minutesAway = appt.date === today ? appt.startMin - nowMinutesLocal() : appt.date > today ? Infinity : -1;
  if (minutesAway < CANCEL_CUTOFF_MIN) return { ok: false, reason: "late" };
  const ids = appt.groupId
    ? (await db.query.appointments.findMany({ where: eq(s.appointments.groupId, appt.groupId), columns: { id: true } })).map((x) => x.id)
    : [appt.id];
  await db.update(s.appointments).set({ status: "cancelled" }).where(and(inArray(s.appointments.id, ids), eq(s.appointments.clientId, appt.clientId)));
  await notifyWaitlist(appt.businessId, appt.date);
  revalidatePath("/me");
  revalidatePath("/dashboard");
  return { ok: true };
}
