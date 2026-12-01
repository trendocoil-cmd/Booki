import Link from "next/link";
import { asc, eq, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getBusinessOf, isAdmin, requireUser } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { fmt } from "@/lib/i18n";
import { formatDate, hhmm, nowMinutesLocal, todayLocal } from "@/lib/time";
import { googleCalendarUrl } from "@/lib/gcal";
import { svcName } from "@/lib/names";
import { btnClass, Logo } from "@/components/ui";
import { Icon } from "@/components/icons";
import { LangSwitch } from "@/components/lang-switch";
import { BizAvatar } from "@/components/dash-nav";
import { logout } from "@/app/actions/auth";
import { BusinessSearch, CancelButton } from "./client";
import { bizAddress, bizCity, bizName } from "@/lib/names";

export const metadata = { title: "Booki" };

export default async function MePage() {
  const user = await requireUser("/me");
  const { locale, t } = await getDict();
  const today = todayLocal();
  const owned = await getBusinessOf(user.id);

  const clientRows = await db.query.clients.findMany({ where: eq(s.clients.phone, user.phone), columns: { id: true } });
  const appts = clientRows.length ? await db.query.appointments.findMany({
    where: inArray(s.appointments.clientId, clientRows.map((c) => c.id)),
    with: { business: true, service: true, staff: true },
    orderBy: [asc(s.appointments.date), asc(s.appointments.startMin)],
  }) : [];

  // Services booked together appear as one booking.
  const groups = new Map<string, typeof appts>();
  for (const a of appts) { const k = a.groupId ?? a.id; groups.set(k, [...(groups.get(k) ?? []), a]); }
  const bookings = [...groups.values()].map((g) => ({
    id: g[0].id, date: g[0].date, start: g[0].startMin, end: g[g.length - 1].endMin, status: g[0].status,
    services: g.map((x) => svcName(x.service, locale)).join(" + "), price: g.reduce((n, x) => n + x.price, 0), staff: g[0].staff.name, biz: { ...g[0].business, name: bizName(g[0].business, locale), city: bizCity(g[0].business, locale), address: bizAddress(g[0].business, locale) },
  }));
  const nowMin = nowMinutesLocal();
  const isAhead = (b: { date: string; end: number }) => b.date > today || (b.date === today && b.end > nowMin);
  const upcoming = bookings.filter((b) => isAhead(b) && b.status !== "cancelled" && b.status !== "completed" && b.status !== "no_show");
  const past = bookings.filter((b) => !upcoming.includes(b)).reverse().slice(0, 10);

  return (
    <div className="min-h-dvh bg-[var(--color-paper)]">
      <header className="border-b border-line/70">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-3 px-4">
          <Link href="/me"><Logo /></Link>
          <div className="flex items-center gap-2">
            <LangSwitch locale={locale} />
            <form action={logout}><button className="h-10 rounded-lg px-3 text-sm text-mute hover:bg-soft hover:text-ink">{t.logout}</button></form>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-3xl gap-8 px-4 py-8 sm:py-12">
        <section className="grid gap-5 text-center">
          <div className="grid gap-2"><h1 className="font-[family-name:var(--font-display)] text-[34px] font-bold sm:text-[44px]">{fmt(t.meHello, { name: user.name.split(" ")[0] })}</h1><p className="text-mute">{t.meSub}</p></div>
          <BusinessSearch locale={locale} />
        </section>

        {isAdmin(user) && (
          <Link href="/admin" className="flex items-center justify-between rounded-2xl bg-ink px-5 py-4 text-white shadow-card hover:bg-ink/90">
            <span className="flex items-center gap-3 font-semibold"><Icon name="gear" size={20} />{t.adminPanel}</span><Icon name="chevL" size={20} />
          </Link>
        )}

        <section className="grid gap-3">
          <h2 className="text-lg font-bold">{t.myBusinesses}</h2>
          {owned ? (
            <Link href="/dashboard" className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-xs transition hover:shadow-card">
              <BizAvatar biz={owned} size={48} />
              <div className="min-w-0 flex-1"><b className="block truncate text-ink">{bizName(owned, locale)}</b><span className="text-sm text-mute">{bizCity(owned, locale)}</span></div>
              <span className={btnClass("secondary", "sm")}>{t.openDashboard}</span>
            </Link>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-line-strong bg-white px-5 py-4">
              <span className="text-mute">{t.noBusiness}</span>
              <Link href="/onboarding" className={btnClass("primary", "sm")}><Icon name="plus" size={16} stroke={2.4} />{t.newBusiness}</Link>
            </div>
          )}
        </section>

        <section className="grid gap-3">
          <h2 className="text-lg font-bold">{t.myAppointments}</h2>
          <h3 className="text-sm font-semibold text-mute">{t.upcoming}</h3>
          {upcoming.length === 0 ? <p className="rounded-2xl border border-line bg-white px-5 py-6 text-center text-mute">{t.noUpcoming}</p> : upcoming.map((b) => (
            <article key={b.id} className="flex overflow-hidden rounded-[22px] border border-line bg-white shadow-[0_2px_4px_rgb(15_23_42/.04),0_18px_36px_-22px_rgb(15_23_42/.3)]">
              <div className="grid w-[86px] shrink-0 content-center justify-items-center gap-0.5 py-4 text-white" style={{ background: b.biz.color }}>
                <span className="text-xs opacity-85">{formatDate(b.date, locale, { weekday: "short" })}</span>
                <b className="font-[family-name:var(--font-display)] text-[32px] leading-none">{Number(b.date.slice(8))}</b>
                <span className="text-xs opacity-85">{formatDate(b.date, locale, { month: "short" })}</span>
                <span className="ltr mt-2 rounded-full bg-white/20 px-2 py-0.5 text-xs font-semibold">{hhmm(b.start)}</span>
              </div>
              <div className="vperf" />
              <div className="grid min-w-0 flex-1 gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/${b.biz.slug}`} className="inline-flex items-center gap-2 text-xs font-semibold text-mute hover:text-ink"><BizAvatar biz={b.biz} size={18} />{b.biz.name}</Link>
                    <b className="mt-1 block truncate text-[16px] text-ink">{b.services}</b>
                    <span className="text-sm text-body"><span className="ltr">{hhmm(b.start)}–{hhmm(b.end)}</span> · {t.with} {b.staff}</span>
                  </div>
                  <b className="font-[family-name:var(--font-display)] text-lg text-ink">₪{b.price}</b>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={googleCalendarUrl({ title: `${b.services} · ${b.biz.name}`, date: b.date, startMin: b.start, endMin: b.end, location: [b.biz.address, b.biz.city].filter(Boolean).join(" ") })}
                    target="_blank" rel="noreferrer" className={btnClass("secondary", "sm", "rounded-full")}><Icon name="cal" size={15} />{t.addToCalendar}</a>
                  <CancelButton id={b.id} locale={locale} />
                </div>
              </div>
            </article>
          ))}
          {past.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-semibold text-mute">{t.past}</h3>
              <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
                {past.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 px-4 py-3">
                    <BizAvatar biz={b.biz} size={32} />
                    <div className="min-w-0 flex-1"><b className="block truncate text-sm text-ink">{b.biz.name} · {b.services}</b>
                      <span className="text-xs text-mute">{formatDate(b.date, locale, { day: "numeric", month: "short", year: "numeric" })} · {String(t[("st_" + b.status) as keyof typeof t] ?? "")}</span></div>
                    <Link href={`/${b.biz.slug}`} className="text-sm font-semibold text-brand hover:underline">{t.bookAgain}</Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
