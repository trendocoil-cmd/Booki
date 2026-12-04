import Link from "next/link";
import { count, desc, gte, sql, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { fmt } from "@/lib/i18n";
import { addDays, formatDate, todayLocal } from "@/lib/time";
import { waLink } from "@/lib/phone";
import { monthlyPrice, staffLimit, subscription, TRIAL_DAYS } from "@/lib/plans";
import { Logo } from "@/components/ui";
import { Icon } from "@/components/icons";
import { LangSwitch } from "@/components/lang-switch";
import { BizAvatar } from "@/components/dash-nav";
import { AddBusiness, AdminActions, AdminSearch, ContactToggle, PlanCell } from "./client";
import { bizName } from "@/lib/names";
import { SecurityCard } from "@/app/dashboard/settings/security";

export const metadata = { title: "Booki · Admin" };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin();
  const { locale, t } = await getDict();
  const q = ((await searchParams).q ?? "").trim().toLowerCase();
  const today = todayLocal();
  const monthStart = today.slice(0, 8) + "01";
  const since30 = addDays(today, -30);
  const d = (x: string) => formatDate(x, locale, { day: "numeric", month: "short", year: "numeric" });

  const [bizRows, [{ users }], apptCounts, staffCounts, pays] = await Promise.all([
    db.query.businesses.findMany({ with: { owner: true }, orderBy: [desc(s.businesses.createdAt)] }),
    db.select({ users: count() }).from(s.users),
    db.select({ id: s.appointments.businessId, n: sql<number>`cast(count(*) as int)` }).from(s.appointments).where(gte(s.appointments.date, since30)).groupBy(s.appointments.businessId),
    db.select({ id: s.staff.businessId, n: sql<number>`cast(count(*) as int)` }).from(s.staff).where(eq(s.staff.active, true)).groupBy(s.staff.businessId),
    db.query.payments.findMany({ with: { business: true }, orderBy: [desc(s.payments.createdAt)], limit: 15 }),
  ]);
  const [msgs, contacts] = await Promise.all([
    db.query.messages.findMany({ with: { business: true }, orderBy: [desc(s.messages.createdAt)], limit: 10 }),
    db.query.contactMessages.findMany({ orderBy: [desc(s.contactMessages.createdAt)], limit: 20 }),
  ]);
  const appts = new Map(apptCounts.map((r) => [r.id, r.n]));
  const staffN = new Map(staffCounts.map((r) => [r.id, r.n]));
  const rows = bizRows.map((b) => ({ b, sub: subscription(b) }));
  const paying = rows.filter((r) => r.sub.kind === "paid" && r.b.status === "active");
  const mrr = paying.reduce((n, r) => n + monthlyPrice(r.b), 0);
  const collected = (await db.select({ n: sql<number>`cast(coalesce(sum(${s.payments.amount}),0) as int)` }).from(s.payments).where(gte(s.payments.createdAt, new Date(monthStart + "T00:00:00Z"))))[0].n;
  const trials = rows.filter((r) => r.sub.kind === "trial").length;
  const expiring = rows.filter((r) => (r.sub.kind === "paid" && r.sub.daysLeft <= 7) || r.sub.kind === "grace" || (r.sub.kind === "trial" && r.sub.daysLeft <= 5));
  const list = q ? rows.filter(({ b }) => [b.name, b.nameHe, b.slug, b.owner.phone, b.owner.name, b.city, b.cityHe].some((x) => x.toLowerCase().includes(q))) : rows;

  const subChip = (sub: (typeof rows)[number]["sub"]) =>
    sub.kind === "paid" ? <span className="rounded-full bg-[#ecfaf1] px-2 py-0.5 text-xs font-semibold text-success">{fmt(t.admPaidUntil, { d: d(sub.until) })}</span>
    : sub.kind === "trial" ? <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand">{t.admTrial} · {fmt(t.admTrialLeft, { n: sub.daysLeft })}</span>
    : sub.kind === "grace" ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">{t.admGrace} · {fmt(t.admTrialLeft, { n: sub.daysLeft })}</span>
    : <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-danger">{t.admExpired}</span>;

  const kpis: [string, string, string, boolean?][] = [
    [t.admMrr, `₪${mrr.toLocaleString("en")}`, `${paying.length} ${t.admMrrHint}`, true],
    [t.admCollected, `₪${collected.toLocaleString("en")}`, ""],
    [t.admBusinesses, String(bizRows.length), `${trials} ${t.admTrials}`],
    [t.admUsers, String(users), ""],
  ];

  return (
    <div className="min-h-dvh bg-soft">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3"><Logo /><span className="rounded-md bg-ink px-2 py-0.5 text-xs font-semibold text-white">Admin</span></div>
          <div className="flex items-center gap-2">
            <Link href="/me" className="hidden h-10 items-center rounded-lg px-3 text-sm text-mute hover:bg-soft hover:text-ink sm:flex">{t.admBack}</Link>
            <LangSwitch locale={locale} />
          </div>
        </div>
      </header>
      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6">
        <div className="grid gap-1"><h1 className="text-2xl font-bold sm:text-3xl">{t.admTitle}</h1><p className="text-mute">{t.admSub}</p></div>

        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map(([label, value, sub, dark]) => (
            <div key={label} className={dark ? "rounded-2xl bg-ink p-5 text-white shadow-card" : "rounded-2xl border border-line bg-white p-5 shadow-xs"}>
              <small className={dark ? "text-white/70" : "text-mute"}>{label}</small>
              <b className="mt-1 block text-3xl font-bold">{value}</b>
              {sub && <small className={dark ? "text-white/60" : "text-faint"}>{sub}</small>}
            </div>
          ))}
        </section>

        <section className="rounded-2xl border border-line bg-white shadow-xs">
          <h2 className="border-b border-line px-5 py-4 text-lg font-semibold">{t.admExpiring}</h2>
          {expiring.length === 0 ? <p className="px-5 py-6 text-sm text-mute">{t.admNothing}</p> : (
            <ul className="divide-y divide-line">
              {expiring.map(({ b, sub }) => (
                <li key={b.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
                  <BizAvatar biz={b} size={30} />
                  <b className="text-ink">{bizName(b, locale)}</b>{subChip(sub)}
                  <a href={waLink(b.owner.phone, fmt(t.renewMsg, { biz: bizName(b, locale), slug: b.slug }))} target="_blank" rel="noreferrer" className="ms-auto inline-flex items-center gap-1.5 text-sm font-semibold text-success hover:underline"><Icon name="wa" size={16} />{b.owner.name} · <span dir="ltr">{b.owner.phone}</span></a>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="text-lg font-semibold">{t.admBusinesses} <span className="text-mute">({list.length})</span></h2>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <AdminSearch placeholder={t.admSearch} defaultValue={q} />
              <AddBusiness locale={locale} trialDays={TRIAL_DAYS} />
            </div>
          </div>
          {list.length === 0 ? <p className="px-5 py-12 text-center text-mute">{t.admEmpty}</p> : (<>
            {/* phones: one card per business */}
            <ul className="divide-y divide-line md:hidden">
              {list.map(({ b, sub }) => {
                const lim = staffLimit(b);
                return (
                  <li key={b.id} className="grid gap-3 px-4 py-4">
                    <div className="flex items-center gap-3">
                      <BizAvatar biz={b} size={40} />
                      <div className="min-w-0 flex-1">
                        <a href={`/${b.slug}`} target="_blank" rel="noreferrer" className="block truncate font-semibold text-ink">{bizName(b, locale)}</a>
                        <a href={waLink(b.owner.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-mute"><Icon name="wa" size={13} />{b.owner.name} · <span dir="ltr">{b.owner.phone}</span></a>
                      </div>
                      {b.status === "active" ? <span className="rounded-full bg-[#ecfaf1] px-2 py-0.5 text-xs font-semibold text-success">{t.admActive}</span> : <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-danger">{t.admSuspended}</span>}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-mute">
                      {subChip(sub)}
                      <span>{t.admStaff}: <b className="text-ink">{staffN.get(b.id) ?? 0} / {Number.isFinite(lim) ? lim : "∞"}</b></span>
                      <span>{t.admAppts30}: <b className="text-ink">{appts.get(b.id) ?? 0}</b></span>
                    </div>
                    <PlanCell id={b.id} plan={b.plan} extra={b.extraStaff} price={monthlyPrice(b)} labels={{ basic: t.plan_basic, pro: t.plan_pro, business: t.plan_business, extra: t.admExtraStaff, paused: t.admStaffPaused }} />
                    <AdminActions id={b.id} name={bizName(b, locale)} status={b.status} monthly={monthlyPrice(b)} locale={locale} />
                  </li>
                );
              })}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[1080px] text-sm">
                <thead className="bg-soft text-xs text-mute">
                  <tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:text-start [&>th]:font-semibold">
                    <th>{t.bizName}</th><th>{t.admOwner}</th><th>{t.admPlan}</th><th>{t.admStaff}</th><th>{t.admSubscription}</th><th className="!text-end">{t.admAppts30}</th><th>{t.admStatus}</th><th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {list.map(({ b, sub }) => {
                    const lim = staffLimit(b);
                    return (
                      <tr key={b.id} className="align-middle [&>td]:px-4 [&>td]:py-3">
                        <td>
                          <a href={`/${b.slug}`} target="_blank" rel="noreferrer" className="flex items-center gap-3">
                            <BizAvatar biz={b} size={34} />
                            <span className="min-w-0"><b className="block truncate text-ink">{bizName(b, locale)}</b><span dir="ltr" className="text-xs text-mute">/{b.slug}</span></span>
                          </a>
                        </td>
                        <td>
                          <span className="block text-ink">{b.owner.name}</span>
                          <a href={waLink(b.owner.phone)} target="_blank" rel="noreferrer" dir="ltr" className="inline-flex items-center gap-1 text-xs text-mute hover:text-success"><Icon name="wa" size={13} />{b.owner.phone}</a>
                        </td>
                        <td><PlanCell id={b.id} plan={b.plan} extra={b.extraStaff} price={monthlyPrice(b)} labels={{ basic: t.plan_basic, pro: t.plan_pro, business: t.plan_business, extra: t.admExtraStaff, paused: t.admStaffPaused }} /></td>
                        <td className="tabular-nums text-ink">{staffN.get(b.id) ?? 0} / {Number.isFinite(lim) ? lim : "∞"}</td>
                        <td>{subChip(sub)}</td>
                        <td className="text-end font-semibold tabular-nums text-ink">{appts.get(b.id) ?? 0}</td>
                        <td>{b.status === "active" ? <span className="rounded-full bg-[#ecfaf1] px-2 py-0.5 text-xs font-semibold text-success">{t.admActive}</span> : <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-danger">{t.admSuspended}</span>}</td>
                        <td><AdminActions id={b.id} name={bizName(b, locale)} status={b.status} monthly={monthlyPrice(b)} locale={locale} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>)}
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
          <h2 className="border-b border-line px-5 py-4 text-lg font-semibold">{t.admPayments}</h2>
          {pays.length === 0 ? <p className="px-5 py-6 text-sm text-mute">{t.admNothing}</p> : (<>
            <ul className="divide-y divide-line md:hidden">
              {pays.map((p) => (
                <li key={p.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                  <div className="min-w-0"><b className="block truncate text-ink">{bizName(p.business, locale)}</b>
                    <span className="text-xs text-mute">{d(p.createdAt.toISOString().slice(0, 10))} · {fmt(t.admMonthsN, { n: p.months })}{p.note ? ` · ${p.note}` : ""}</span></div>
                  <b className="tabular-nums text-ink">₪{p.amount}</b>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-soft text-xs text-mute"><tr className="[&>th]:px-4 [&>th]:py-3 [&>th]:text-start [&>th]:font-semibold"><th>{t.admWhen}</th><th>{t.bizName}</th><th className="!text-end">{t.admAmount}</th><th>{t.admCovers}</th><th>{t.admNote}</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {pays.map((p) => (
                    <tr key={p.id} className="[&>td]:px-4 [&>td]:py-3">
                      <td className="text-mute">{d(p.createdAt.toISOString().slice(0, 10))}</td>
                      <td className="font-medium text-ink">{bizName(p.business, locale)} <span className="text-xs text-mute">· {String(t[("plan_" + p.plan) as keyof typeof t] ?? p.plan)}</span></td>
                      <td className="text-end font-semibold tabular-nums text-ink">₪{p.amount}</td>
                      <td className="text-mute">{fmt(t.admMonthsN, { n: p.months })} · {d(p.coversFrom)} – {d(p.coversTo)}</td>
                      <td className="text-mute">{p.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>)}
        </section>
        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
          <h2 className="border-b border-line px-5 py-4 text-lg font-semibold">{t.admContact}</h2>
          {contacts.length === 0 ? <p className="px-5 py-6 text-sm text-mute">{t.admNothing}</p> : (
            <ul className="divide-y divide-line">
              {contacts.map((c) => (
                <li key={c.id} className={c.handled ? "grid gap-1 px-5 py-4 opacity-60" : "grid gap-1 px-5 py-4"}>
                  <div className="flex flex-wrap items-center gap-2">
                    <b className="text-ink">{c.name}</b>
                    <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold text-brand">{c.topic}</span>
                    <span className="text-xs text-faint">{d(c.createdAt.toISOString().slice(0, 10))}</span>
                    <span className="ms-auto flex items-center gap-2">
                      <a href={waLink(c.phone)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-success"><Icon name="wa" size={15} /><span dir="ltr">{c.phone}</span></a>
                      <ContactToggle id={c.id} handled={c.handled} label={t.admHandled} />
                    </span>
                  </div>
                  {c.email && <span dir="ltr" className="text-end text-xs text-mute">{c.email}</span>}
                  <p className="whitespace-pre-wrap text-sm text-body">{c.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-xs">
          <h2 className="border-b border-line px-5 py-4 text-lg font-semibold">{t.admMessages}</h2>
          {msgs.length === 0 ? <p className="px-5 py-6 text-sm text-mute">{t.admNothing}</p> : (
            <ul className="divide-y divide-line">
              {msgs.map((m) => (
                <li key={m.id} className="grid gap-1.5 px-5 py-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <b className="text-sm text-ink">{m.business?.name ?? "Booki"}</b>
                    <span dir="ltr" className="text-mute">→ {m.phone}</span>
                    <span className="rounded-full bg-soft-2 px-2 py-0.5 font-semibold text-mute">{m.kind}</span>
                    {m.status === "test" && <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800">{t.admMsgTest}</span>}
                    <span className="ms-auto text-faint">{m.createdAt.toISOString().slice(11, 16)} · {d(m.createdAt.toISOString().slice(0, 10))}</span>
                  </div>
                  <p className="whitespace-pre-wrap rounded-xl bg-[#dcf8c6]/60 px-3 py-2 text-sm text-[#111b21]">{m.body}</p>
                </li>
              ))}
            </ul>
          )}
        </section>
        <SecurityCard wide locale={locale} hasPassword={!!me.passwordHash} phone={me.phone} />
      </main>
    </div>
  );
}
