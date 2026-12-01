import { requireBusiness } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { SettingsForm } from "./form";
import { SecurityCard } from "./security";
import { RemindersCard } from "./reminders";
import { messagesThisMonth, whatsappLive } from "@/lib/whatsapp";
import { messageQuota } from "@/lib/plans";

export default async function SettingsPage() {
  const { user, business: b } = await requireBusiness();
  const { locale } = await getDict();
  return (
    <>
    <SettingsForm locale={locale} biz={{ name: b.name, nameHe: b.nameHe, slug: b.slug, phone: b.phone, city: b.city, cityHe: b.cityHe, address: b.address, addressHe: b.addressHe, about: b.about, aboutHe: b.aboutHe, color: b.color, logo: b.logo, cover: b.cover, coverColor: b.coverColor, instagram: b.instagram, waze: b.waze, locale: b.locale, slotStep: b.slotStep, plan: b.plan }} />
    <RemindersCard locale={locale} used={await messagesThisMonth(b.id)} quota={messageQuota(b)} testMode={!whatsappLive()}
      initial={{ notifyOnBook: b.notifyOnBook, remindHours: b.remindHours, autoRelease: b.autoRelease, releaseHours: b.releaseHours }} />
    <SecurityCard locale={locale} hasPassword={!!user.passwordHash} phone={user.phone} />
    </>
  );
}
