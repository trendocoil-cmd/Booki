import { getDict } from "@/lib/locale";
import { SITE } from "@/lib/site";
import { waLink } from "@/lib/phone";
import { SiteShell } from "@/components/legal-page";
import { Icon, SocialIcon } from "@/components/icons";
import { ContactForm } from "./form";

export const metadata = { title: "تواصل معنا · Booki" };

export default async function Contact() {
  const { locale, t } = await getDict();
  const cards = [
    { href: waLink(SITE.phone), icon: <SocialIcon name="whatsapp" size={22} />, color: "#12924b", bg: "#e7f8ee", label: t.contactWa, value: SITE.phone, hint: t.contactWaHint, ltr: true },
    { href: `mailto:${SITE.email}`, icon: <Icon name="mail" size={20} />, color: "#4361ee", bg: "#eef2ff", label: t.contactEmailL, value: SITE.email, ltr: true },
    { href: `tel:${SITE.phone}`, icon: <SocialIcon name="phone" size={20} />, color: "#0f172a", bg: "#eef0f4", label: t.contactPhoneL, value: SITE.phone, ltr: true },
  ];
  return (
    <SiteShell locale={locale}>
      <main className="mx-auto grid max-w-5xl gap-10 px-4 pb-20 pt-10 sm:px-6 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start">
        <div className="grid gap-6">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-[34px] font-bold leading-tight sm:text-[44px]">{t.contactTitle}</h1>
            <p className="mt-3 text-[17px] text-body">{t.contactSub}</p>
          </div>
          <div className="grid gap-3">
            {cards.map((c) => (
              <a key={c.label} href={c.href} target={c.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer"
                className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-card">
                <span className="grid size-12 place-items-center rounded-2xl" style={{ background: c.bg, color: c.color }}>{c.icon}</span>
                <span className="min-w-0 flex-1"><b className="block text-ink">{c.label}</b><span dir={c.ltr ? "ltr" : undefined} className="text-sm text-mute">{c.value}</span></span>
                {c.hint && <span className="rounded-full bg-[#ecfaf1] px-2.5 py-1 text-xs font-semibold text-success">{c.hint}</span>}
              </a>
            ))}
          </div>
          <p className="text-sm text-mute">{[SITE.legalName, SITE.address].filter(Boolean).join(" · ")}</p>
        </div>
        <ContactForm locale={locale} />
      </main>
    </SiteShell>
  );
}
