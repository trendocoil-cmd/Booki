import Link from "next/link";
import { getLocaleChoice } from "@/lib/locale";
import { DICTS, fmt, isLocale, type Locale } from "@/lib/i18n";
import { formatDate, hhmm } from "@/lib/time";
import { bizName, svcName } from "@/lib/names";
import { minutesUntil, visitByToken } from "@/lib/notify";
import { Ticket, type TicketData } from "@/components/ticket";
import { LangSwitch } from "@/components/lang-switch";
import { VisitActions } from "./actions";

export const metadata = { title: "Booki", robots: { index: false } };
export const dynamic = "force-dynamic";

/**
 * The customer's private page for one visit (link in the WhatsApp messages).
 * Nothing happens on GET — link previews in WhatsApp must not confirm or cancel anything.
 */
export default async function VisitPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const v = await visitByToken(token);
  const choice = await getLocaleChoice();
  const locale: Locale = choice ?? (v && isLocale(v.client.locale) ? v.client.locale : "ar");
  const t = DICTS[locale];

  if (!v) {
    return (
      <div className="grid min-h-dvh place-items-center bg-[var(--color-surface)] px-4 text-center">
        <p className="max-w-sm rounded-3xl border border-line bg-white p-8 text-mute shadow-card">{t.cNotFound}</p>
      </div>
    );
  }

  const live = v.rows.filter((r) => r.status !== "cancelled");
  const cancelled = live.length === 0;
  const left = minutesUntil(v.first.date, v.first.startMin);
  const past = left <= 0;
  const confirmed = live.length > 0 && live.every((r) => r.confirmedAt);
  const name = bizName(v.business, locale);
  const color = v.business.color;
  const brand = { ["--color-brand" as string]: color, ["--color-brand-hover" as string]: `color-mix(in srgb, ${color} 85%, black)`, ["--color-brand-50" as string]: `color-mix(in srgb, ${color} 8%, white)`, ["--color-brand-100" as string]: `color-mix(in srgb, ${color} 20%, white)` };
  const total = v.rows.reduce((a, r) => a + r.price, 0);
  const ticket: TicketData = {
    biz: { name, logo: v.business.logo, color },
    label: t.cTitle,
    services: v.rows.map((r, i) => ({ name: svcName(v.services[i] ?? { name: "", nameHe: "" }, locale), price: r.price })),
    rows: [
      { k: t.date, v: formatDate(v.first.date, locale) },
      { k: t.staffMember, v: v.staff.name },
      { k: t.time, v: `${hhmm(v.first.startMin)} – ${hhmm(v.last.endMin)}`, big: true, ltr: true },
    ],
    total: { k: t.totalLabel, v: `₪${total}` },
  };

  return (
    <div lang={locale} style={brand} className="min-h-dvh bg-[var(--color-surface)] px-4 pb-10 pt-6">
      <div className="mx-auto grid max-w-md gap-5">
        <div className="flex items-center justify-between">
          <Link href={`/${v.business.slug}`} className="text-sm font-semibold text-brand hover:underline">{name}</Link>
          <LangSwitch locale={locale} />
        </div>
        <Ticket d={ticket} notch="var(--color-surface)" className={cancelled ? "opacity-60 grayscale" : ""} />
        {cancelled ? (
          <Status tone="mute">{t.cCancelled}</Status>
        ) : past ? (
          <Status tone="mute">{t.cPast}</Status>
        ) : (
          <VisitActions token={token} locale={locale} confirmed={confirmed} canCancel={left >= 120} />
        )}
        {(cancelled || past) && (
          <Link href={`/${v.business.slug}`} className="inline-flex h-12 items-center justify-center rounded-2xl bg-brand px-5 font-bold text-white">{t.cBookAgain}</Link>
        )}
        <p className="text-center text-xs text-faint">{fmt(t.cWith, { staff: v.staff.name })} · Booki</p>
      </div>
    </div>
  );
}

function Status({ children, tone }: { children: React.ReactNode; tone: "mute" | "ok" }) {
  return <p className={tone === "ok" ? "rounded-2xl bg-[#ecfaf1] px-4 py-3 text-center font-semibold text-success" : "rounded-2xl bg-white px-4 py-3 text-center font-semibold text-mute"}>{children}</p>;
}
