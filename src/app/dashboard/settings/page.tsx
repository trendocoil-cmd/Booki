import { requireBusiness } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { SettingsForm } from "./form";
import { SecurityCard } from "./security";
import { RemindersCard } from "./reminders";
import { messagesThisMonth, whatsappLive } from "@/lib/whatsapp";
import { hasProFeatures, messageQuota, SUPPORT_PHONE } from "@/lib/plans";
import { waLink } from "@/lib/phone";
import { fmt } from "@/lib/i18n";
import { bizName } from "@/lib/names";

export default async function SettingsPage() {
  const { user, business: b } = await requireBusiness();
  const { locale, t } = await getDict();
  return (
    <>
    <SettingsForm locale={locale} biz={{ name: b.name, nameHe: b.nameHe, slug: b.slug, phone: b.phone, city: b.city, cityHe: b.cityHe, address: b.address, addressHe: b.addressHe, about: b.about, aboutHe: b.aboutHe, color: b.color, logo: b.logo, cover: b.cover, coverColor: b.coverColor, instagram: b.instagram, waze: b.waze, locale: b.locale, slotStep: b.slotStep, plan: b.plan }} />
    <RemindersCard locale={locale} used={await messagesThisMonth(b.id)} quota={messageQuota(b)} testMode={!whatsappLive()}
      pro={hasProFeatures(b)} upgradeUrl={waLink(SUPPORT_PHONE, fmt(t.renewMsg, { biz: bizName(b, locale), slug: b.slug }))}
      initial={{ notifyOnBook: b.notifyOnBook, remindHours: b.remindHours, autoRelease: b.autoRelease, releaseHours: b.releaseHours }} />
    <SecurityCard locale={locale} hasPassword={!!user.passwordHash} phone={user.phone} />
    </>
  );
}
