"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getBusinessOf, requireBusiness, requireUser } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { normalizePhone } from "@/lib/phone";
import { cleanSlug, isValidSlug } from "@/lib/slug";
import { isLocale } from "@/lib/i18n";
import { BRAND_COLORS, isHex } from "@/lib/colors";
import { cleanInstagram, cleanWaze } from "@/lib/social";
import { TRIAL_DAYS } from "@/lib/plans";
import type { FormState } from "./auth";

// Sun–Thu 09:00–19:00, Fri 09:00–14:00, Sat off
const DEFAULT_HOURS = [0, 1, 2, 3, 4].map((weekday) => ({ weekday, startMin: 540, endMin: 1140 })).concat([{ weekday: 5, startMin: 540, endMin: 840 }]);

const slugTaken = async (slug: string) => !!(await db.query.businesses.findFirst({ where: eq(s.businesses.slug, slug), columns: { id: true } }));

export async function createBusiness(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const { t, locale } = await getDict();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const nameHe = String(fd.get("nameHe") ?? "").trim().slice(0, 80);
  const slug = cleanSlug(String(fd.get("slug") ?? ""));
  const phoneRaw = String(fd.get("phone") ?? "");
  const city = String(fd.get("city") ?? "").trim().slice(0, 60);
  const cityHe = String(fd.get("cityHe") ?? "").trim().slice(0, 60);
  const fields = { name, nameHe, slug, phone: phoneRaw, city, cityHe };
  if (!name && !nameHe) return { error: t.required, fields };
  if (!isValidSlug(slug)) return { error: t.slugInvalid, fields };
  const phone = normalizePhone(phoneRaw);
  if (!phone) return { error: t.invalidPhone, fields };
  if (await slugTaken(slug)) return { error: t.slugTaken, fields };
  if (await getBusinessOf(user.id)) redirect("/dashboard");

  await db.transaction(async (tx) => {
    const [b] = await tx.insert(s.businesses).values({ ownerId: user.id, name: name || nameHe, nameHe, slug, phone, city, cityHe, locale, trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 864e5) }).returning();
    const [m] = await tx.insert(s.staff).values({ businessId: b.id, name: user.name, phone: user.phone, color: "sky" }).returning();
    await tx.insert(s.workingHours).values(DEFAULT_HOURS.map((h) => ({ ...h, staffId: m.id })));
  });
  redirect("/dashboard");
}

export async function updateBusiness(_: FormState, fd: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const { t } = await getDict();
  const name = String(fd.get("name") ?? "").trim().slice(0, 80);
  const nameHe = String(fd.get("nameHe") ?? "").trim().slice(0, 80);
  const slug = cleanSlug(String(fd.get("slug") ?? ""));
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  const color = String(fd.get("color") ?? "");
  const locale = String(fd.get("locale") ?? "ar");
  const slotStep = Number(fd.get("slotStep"));
  const logo = String(fd.get("logo") ?? "");
  if (!name && !nameHe) return { error: t.required };
  if (!isValidSlug(slug)) return { error: t.slugInvalid };
  if (!phone) return { error: t.invalidPhone };
  if (slug !== business.slug && (await slugTaken(slug))) return { error: t.slugTaken };
  const cover = String(fd.get("cover") ?? "");
  const coverColor = String(fd.get("coverColor") ?? "");
  const img = /^data:image\/(png|jpeg|webp);base64,/;
  if (logo && (!img.test(logo) || logo.length > 300_000)) return { error: t.logoTooBig };
  if (cover && (!img.test(cover) || cover.length > 900_000)) return { error: t.logoTooBig };

  await db.update(s.businesses).set({
    name: name || nameHe, nameHe, slug, phone,
    city: String(fd.get("city") ?? "").trim().slice(0, 60),
    cityHe: String(fd.get("cityHe") ?? "").trim().slice(0, 60),
    address: String(fd.get("address") ?? "").trim().slice(0, 120),
    addressHe: String(fd.get("addressHe") ?? "").trim().slice(0, 120),
    about: String(fd.get("about") ?? "").trim().slice(0, 300),
    aboutHe: String(fd.get("aboutHe") ?? "").trim().slice(0, 300),
    color: BRAND_COLORS.includes(color) || isHex(color) ? color : business.color,
    coverColor: isHex(coverColor) ? coverColor : business.coverColor,
    cover: cover || null,
    instagram: cleanInstagram(String(fd.get("instagram") ?? "")),
    waze: cleanWaze(String(fd.get("waze") ?? "")),
    locale: isLocale(locale) ? locale : business.locale,
    slotStep: [10, 15, 20, 30, 60].includes(slotStep) ? slotStep : business.slotStep,
    logo: logo || null,
  }).where(eq(s.businesses.id, business.id));
  revalidatePath("/dashboard", "layout");
  return { fields: { ok: String(Date.now()) } };
}

/** WhatsApp settings: booking message, reminder time, auto-release of unconfirmed visits. */
export async function saveReminders(input: { notifyOnBook: boolean; remindHours: number; autoRelease: boolean; releaseHours: number }): Promise<{ ok: boolean; error?: string }> {
  const { business } = await requireBusiness();
  const { t } = await getDict();
  const remindHours = [0, 2, 3, 6, 12, 24, 48].includes(Number(input.remindHours)) ? Number(input.remindHours) : 24;
  const releaseHours = [1, 2, 3, 6, 12].includes(Number(input.releaseHours)) ? Number(input.releaseHours) : 3;
  const autoRelease = !!input.autoRelease && remindHours > 0;
  if (autoRelease && releaseHours >= remindHours) return { ok: false, error: t.remBadRelease };
  await db.update(s.businesses).set({ notifyOnBook: !!input.notifyOnBook, remindHours, autoRelease, releaseHours }).where(eq(s.businesses.id, business.id));
  revalidatePath("/dashboard/settings");
  return { ok: true };
}
