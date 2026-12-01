"use server";
import { revalidatePath } from "next/cache";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireBusiness, requireMember } from "@/lib/auth";
import { newToken, sendBookingConfirmation } from "@/lib/notify";
import { getDict } from "@/lib/locale";
import { normalizePhone } from "@/lib/phone";
import { isValidDate, parseHHMM } from "@/lib/time";
import { upsertClient } from "@/lib/clients";
import { notifyWaitlist } from "@/lib/waitlist";
import type { FormState } from "./auth";

const STATUSES = ["booked", "confirmed", "completed", "cancelled", "no_show"];

/** Appointment added by the owner from the calendar. Allowed outside working hours, never overlapping. */
export async function createManualAppointment(_: FormState, fd: FormData): Promise<FormState> {
  const { business, role, staffId: ownStaff } = await requireMember();
  const { t } = await getDict();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  const date = String(fd.get("date") ?? "");
  const startMin = parseHHMM(String(fd.get("time") ?? ""));
  // staff can only book into their own column
  const staffId = role === "staff" ? ownStaff! : String(fd.get("staffId") ?? "");
  const serviceId = String(fd.get("serviceId") ?? "");
  const note = String(fd.get("note") ?? "").trim().slice(0, 500);
  if (!name || !isValidDate(date) || startMin == null) return { error: t.required };
  if (!phone) return { error: t.invalidPhone };

  const [service, member] = await Promise.all([
    db.query.services.findFirst({ where: and(eq(s.services.id, serviceId), eq(s.services.businessId, business.id)) }),
    db.query.staff.findFirst({ where: and(eq(s.staff.id, staffId), eq(s.staff.businessId, business.id)) }),
  ]);
  if (!service || !member) return { error: t.required };
  const endMin = startMin + service.durationMin;

  const clash = await db.query.appointments.findFirst({
    where: and(eq(s.appointments.staffId, staffId), eq(s.appointments.date, date), ne(s.appointments.status, "cancelled"), lt(s.appointments.startMin, endMin), gt(s.appointments.endMin, startMin)),
    columns: { id: true },
  });
  if (clash) return { error: t.overlap };

  const client = await upsertClient(business.id, name, phone, String(fd.get("lang") ?? ""));
  const [row] = await db.insert(s.appointments).values({
    businessId: business.id, staffId, serviceId, clientId: client.id, date, startMin, endMin, price: service.price, source: "manual", status: "confirmed", note, confirmToken: newToken(),
  }).returning({ id: s.appointments.id });
  if (fd.get("notify") !== "off") await sendBookingConfirmation(row.id).catch((e) => console.error("[booking message]", e));
  revalidatePath("/dashboard");
  return { fields: { ok: String(Date.now()) } };
}

export async function setAppointmentStatus(id: string, status: string) {
  const { business, role, staffId: ownStaff } = await requireMember();
  if (!STATUSES.includes(status)) return;
  const appt = await db.query.appointments.findFirst({ where: and(eq(s.appointments.id, id), eq(s.appointments.businessId, business.id)), columns: { date: true, groupId: true, staffId: true } });
  if (!appt || (role === "staff" && appt.staffId !== ownStaff)) return;
  // services booked together are cancelled together
  const where = status === "cancelled" && appt.groupId ? and(eq(s.appointments.groupId, appt.groupId), eq(s.appointments.businessId, business.id)) : and(eq(s.appointments.id, id), eq(s.appointments.businessId, business.id));
  await db.update(s.appointments).set({ status }).where(where);
  if (status === "cancelled") await notifyWaitlist(business.id, appt.date);
  revalidatePath("/dashboard");
}

export async function removeWaitlistEntry(id: string) {
  const { business } = await requireBusiness();
  await db.update(s.waitlist).set({ status: "removed" }).where(and(eq(s.waitlist.id, String(id)), eq(s.waitlist.businessId, business.id)));
  revalidatePath("/dashboard");
}
