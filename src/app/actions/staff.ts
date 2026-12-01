"use server";
import { revalidatePath } from "next/cache";
import { and, asc, count, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireBusiness } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { parseHHMM } from "@/lib/time";
import { TINTS } from "@/lib/colors";
import { staffLimit } from "@/lib/plans";
import { normalizePhone } from "@/lib/phone";
import type { FormState } from "./auth";

async function ownStaff(id: string) {
  const { business, user } = await requireBusiness();
  const m = await db.query.staff.findFirst({ where: and(eq(s.staff.id, id), eq(s.staff.businessId, business.id)) });
  if (!m) throw new Error("not found");
  return { ...m, isOwner: m.phone === user.phone };
}

/** Login phone for a staff member: required, valid, not the owner's and not used by another staff member here. */
async function checkStaffPhone(businessId: string, ownerPhone: string, raw: string, selfId: string | null, t: Awaited<ReturnType<typeof getDict>>["t"]) {
  const phone = normalizePhone(raw);
  if (!phone) return { error: t.invalidPhone };
  if (phone === ownerPhone) return { error: t.phoneTaken };
  const dup = await db.query.staff.findFirst({ where: and(eq(s.staff.businessId, businessId), eq(s.staff.phone, phone)), columns: { id: true } });
  if (dup && dup.id !== selfId) return { error: t.phoneTaken };
  return { phone };
}

export async function createStaff(_: FormState, fd: FormData): Promise<FormState> {
  const { business, user } = await requireBusiness();
  const { t } = await getDict();
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  if (!name) return { error: t.required };
  const ph = await checkStaffPhone(business.id, user.phone, String(fd.get("phone") ?? ""), null, t);
  if ("error" in ph) return { error: ph.error, fields: { name, phone: String(fd.get("phone") ?? "") } };
  const [{ n }] = await db.select({ n: count() }).from(s.staff).where(eq(s.staff.businessId, business.id));
  const [{ active }] = await db.select({ active: count() }).from(s.staff).where(and(eq(s.staff.businessId, business.id), eq(s.staff.active, true)));
  if (active >= staffLimit(business)) return { error: t.staffLimitReached };
  // New staff start with the same hours as the first staff member.
  const first = await db.query.staff.findFirst({ where: eq(s.staff.businessId, business.id), with: { hours: true }, orderBy: [asc(s.staff.sortOrder)] });
  await db.transaction(async (tx) => {
    const [m] = await tx.insert(s.staff).values({ businessId: business.id, name, phone: ph.phone, sortOrder: n, color: TINTS[n % TINTS.length] }).returning();
    if (first?.hours.length) await tx.insert(s.workingHours).values(first.hours.map(({ weekday, startMin, endMin }) => ({ weekday, startMin, endMin, staffId: m.id })));
  });
  revalidatePath("/dashboard", "layout");
  return { fields: { ok: String(Date.now()) } };
}

export async function saveStaff(_: FormState, fd: FormData): Promise<FormState> {
  const { t } = await getDict();
  const m = await ownStaff(String(fd.get("id")));
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  const color = String(fd.get("color") ?? "");
  if (!name) return { error: t.required };
  let phone = m.phone;
  if (!m.isOwner) {
    const ph = await checkStaffPhone(m.businessId, (await requireBusiness()).user.phone, String(fd.get("phone") ?? ""), m.id, t);
    if ("error" in ph) return { error: ph.error };
    phone = ph.phone;
  }

  const hours: { weekday: number; startMin: number; endMin: number; breakStartMin: number | null; breakEndMin: number | null }[] = [];
  for (let d = 0; d < 7; d++) {
    if (fd.get(`on-${d}`) !== "on") continue;
    const a = parseHHMM(String(fd.get(`start-${d}`) ?? "")), b = parseHHMM(String(fd.get(`end-${d}`) ?? ""));
    if (a == null || b == null || b <= a) return { error: `${t.days[d]}: ${t.badHours}` };
    let bs: number | null = null, be: number | null = null;
    if (fd.get(`brk-${d}`) === "on") {
      bs = parseHHMM(String(fd.get(`bstart-${d}`) ?? "")); be = parseHHMM(String(fd.get(`bend-${d}`) ?? ""));
      if (bs == null || be == null || be <= bs || bs <= a || be >= b) return { error: `${t.days[d]}: ${t.badBreak}` };
    }
    hours.push({ weekday: d, startMin: a, endMin: b, breakStartMin: bs, breakEndMin: be });
  }
  await db.transaction(async (tx) => {
    await tx.update(s.staff).set({ name, phone, color: (TINTS as readonly string[]).includes(color) ? color : m.color }).where(eq(s.staff.id, m.id));
    await tx.delete(s.workingHours).where(eq(s.workingHours.staffId, m.id));
    if (hours.length) await tx.insert(s.workingHours).values(hours.map((h) => ({ ...h, staffId: m.id })));
  });
  revalidatePath("/dashboard", "layout");
  return { fields: { ok: String(Date.now()) } };
}

export async function toggleStaff(id: string): Promise<{ error?: string }> {
  const m = await ownStaff(id);
  if (m.isOwner) return {}; // the owner's own column can't be paused
  if (!m.active) {
    const { business } = await requireBusiness();
    const [{ active }] = await db.select({ active: count() }).from(s.staff).where(and(eq(s.staff.businessId, business.id), eq(s.staff.active, true)));
    if (active >= staffLimit(business)) return { error: (await getDict()).t.staffLimitReached };
  }
  await db.update(s.staff).set({ active: !m.active }).where(eq(s.staff.id, id));
  revalidatePath("/dashboard", "layout");
  return {};
}
