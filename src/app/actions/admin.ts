"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { addDaysStr, addMonths, isPlan, TRIAL_DAYS } from "@/lib/plans";
import { enforceStaffLimit } from "@/lib/staff-limit";
import { todayLocal } from "@/lib/time";
import { getBusinessOf } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { isLocale } from "@/lib/i18n";
import { normalizePhone } from "@/lib/phone";
import { cleanSlug, isValidSlug } from "@/lib/slug";
import { insertBusiness } from "@/lib/new-business";

const byId = (id: string) => eq(s.businesses.id, String(id));

export async function adminSetPlan(businessId: string, plan: string): Promise<number> {
  await requireAdmin();
  if (!isPlan(plan)) return 0;
  await db.update(s.businesses).set({ plan }).where(byId(businessId));
  const paused = await enforceStaffLimit(businessId);
  revalidatePath("/admin"); revalidatePath("/dashboard", "layout");
  return paused;
}

export async function adminSetExtraStaff(businessId: string, n: number): Promise<number> {
  await requireAdmin();
  const v = Math.max(0, Math.min(50, Math.round(Number(n) || 0)));
  await db.update(s.businesses).set({ extraStaff: v }).where(byId(businessId));
  const paused = await enforceStaffLimit(businessId);
  revalidatePath("/admin"); revalidatePath("/dashboard", "layout");
  return paused;
}

export async function adminToggleStatus(businessId: string) {
  await requireAdmin();
  const b = await db.query.businesses.findFirst({ where: byId(businessId), columns: { status: true } });
  if (!b) return;
  await db.update(s.businesses).set({ status: b.status === "active" ? "suspended" : "active" }).where(byId(businessId));
  revalidatePath("/admin");
}

export async function adminExtendTrial(businessId: string) {
  await requireAdmin();
  const b = await db.query.businesses.findFirst({ where: byId(businessId), columns: { trialEndsAt: true } });
  if (!b) return;
  const base = Math.max(Date.now(), b.trialEndsAt.getTime());
  await db.update(s.businesses).set({ trialEndsAt: new Date(base + TRIAL_DAYS * 864e5) }).where(byId(businessId));
  revalidatePath("/admin");
}

/** Records money received outside the system and extends the paid period by N months. */
export async function adminRecordPayment(input: { businessId: string; months: number; amount: number; note: string }) {
  await requireAdmin();
  const months = Math.max(1, Math.min(24, Math.round(Number(input.months) || 1)));
  const amount = Math.max(0, Math.round(Number(input.amount) || 0));
  const b = await db.query.businesses.findFirst({ where: byId(input.businessId), columns: { id: true, plan: true, paidUntil: true } });
  if (!b) return { ok: false };
  const today = todayLocal();
  const from = b.paidUntil && b.paidUntil >= today ? addDaysStr(b.paidUntil, 1) : today;
  const nextStart = addMonths(from, months);
  // 29 Nov + 3 months lands on 28 Feb (clamped): keep that day instead of stopping a day short.
  const to = Number(nextStart.slice(8)) < Number(from.slice(8)) ? nextStart : addDaysStr(nextStart, -1);
  await db.insert(s.payments).values({ businessId: b.id, amount, months, plan: b.plan, coversFrom: from, coversTo: to, note: String(input.note ?? "").slice(0, 200) });
  await db.update(s.businesses).set({ paidUntil: to, status: "active" }).where(byId(b.id));
  revalidatePath("/admin");
  return { ok: true, to };
}

export async function adminToggleContact(id: string) {
  await requireAdmin();
  const m = await db.query.contactMessages.findFirst({ where: eq(s.contactMessages.id, String(id)), columns: { handled: true } });
  if (m) await db.update(s.contactMessages).set({ handled: !m.handled }).where(eq(s.contactMessages.id, String(id)));
  revalidatePath("/admin");
}

/**
 * Opens a business for someone else. The owner then signs in at /login with their phone
 * (WhatsApp code, then they choose a password) and finds the business ready.
 */
export async function adminCreateBusiness(input: {
  ownerName: string; ownerPhone: string; name: string; nameHe: string; slug: string; phone: string; city: string; cityHe: string; locale: string;
}): Promise<{ ok: true; slug: string } | { ok: false; error: string; field?: string }> {
  await requireAdmin();
  const { t } = await getDict();
  const str = (v: unknown, n: number) => String(v ?? "").trim().slice(0, n);
  const ownerName = str(input.ownerName, 80);
  const name = str(input.name, 80), nameHe = str(input.nameHe, 80);
  const slug = cleanSlug(String(input.slug ?? ""));
  const ownerPhone = normalizePhone(String(input.ownerPhone ?? ""));
  const phone = input.phone?.trim() ? normalizePhone(input.phone) : ownerPhone;
  const locale = isLocale(input.locale) ? input.locale : "ar";
  if (!ownerName) return { ok: false, error: t.required, field: "ownerName" };
  if (!ownerPhone) return { ok: false, error: t.invalidPhone, field: "ownerPhone" };
  if (!name && !nameHe) return { ok: false, error: t.required, field: "name" };
  if (!isValidSlug(slug)) return { ok: false, error: t.slugInvalid, field: "slug" };
  if (!phone) return { ok: false, error: t.invalidPhone, field: "phone" };
  if (await db.query.businesses.findFirst({ where: eq(s.businesses.slug, slug), columns: { id: true } })) return { ok: false, error: t.slugTaken, field: "slug" };

  let owner = await db.query.users.findFirst({ where: eq(s.users.phone, ownerPhone) });
  if (owner && (await getBusinessOf(owner.id))) return { ok: false, error: t.admOwnerHasBiz, field: "ownerPhone" };
  if (!owner) [owner] = await db.insert(s.users).values({ phone: ownerPhone, name: ownerName, locale }).returning();

  await insertBusiness(owner, { name, nameHe, slug, phone, city: str(input.city, 60), cityHe: str(input.cityHe, 60), locale });
  revalidatePath("/admin");
  return { ok: true, slug };
}
