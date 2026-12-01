"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { DICTS, type Locale } from "@/lib/i18n";
import { Icon } from "./icons";
import { cx, Logo } from "./ui";
import { LangSwitch } from "./lang-switch";
import { logout } from "@/app/actions/auth";

type Biz = { name: string; slug: string; logo: string | null; color: string; city: string };

export function DashNav({ locale, biz, plan, origin, staffName }: { locale: Locale; biz: Biz; plan: { name: string; text: string; tone: "ok" | "info" | "warn"; renewUrl: string } | null; origin: string; staffName?: string }) {
  const t = DICTS[locale];
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setOpen(false), [path]);

  // staff only get their own calendar and their password
  const links = (plan ? [
    ["/dashboard", "cal", t.navCalendar],
    ["/dashboard/clients", "users", t.navClients],
    ["/dashboard/services", "tag", t.navServices],
    ["/dashboard/staff", "clock", t.navStaff],
    ["/dashboard/settings", "gear", t.navSettings],
  ] : [
    ["/dashboard", "cal", t.navMyCalendar],
    ["/dashboard/password", "lock", t.changePw],
  ]) as readonly (readonly [string, string, string])[];
  const url = `${origin}/${biz.slug}`;
  const copy = async () => { try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} };

  const panel = (
    <div className="flex h-full flex-col gap-1 p-3">
      <div className="mb-2 flex items-center gap-3 border-b border-line px-2 pb-4 pt-1">
        <BizAvatar biz={biz} size={38} />
        <div className="min-w-0"><b className="block truncate text-[15px] text-ink">{biz.name}</b><small className="text-mute">{staffName ? `${staffName} · ${t.staffRole}` : biz.city}</small></div>
      </div>
      <nav className="grid gap-0.5">
        {links.map(([href, icon, label]) => {
          const on = href === "/dashboard" ? path === href : path.startsWith(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined}
              className={cx("flex h-10 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors", on ? "bg-brand-50 font-semibold text-brand" : "text-body hover:bg-soft hover:text-ink")}>
              <Icon name={icon} size={18} />{label}
            </Link>
          );
        })}
      </nav>
      <div className="mt-4 grid gap-2 rounded-xl border border-line bg-soft p-3">
        <span className="text-xs font-medium text-mute">{t.bookingLink}</span>
        <span dir="ltr" className="truncate text-sm font-medium text-ink">{url.replace(/^https?:\/\//, "")}</span>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={copy} className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-line-strong bg-white text-xs font-semibold text-ink hover:border-faint">
            <Icon name={copied ? "check" : "copy"} size={14} />{copied ? t.copied : t.copy}
          </button>
          <a href={`/${biz.slug}`} target="_blank" className="inline-flex h-8 items-center justify-center gap-1.5 rounded-md border border-line-strong bg-white text-xs font-semibold text-ink hover:border-faint">
            <Icon name="ext" size={14} />{t.open}
          </a>
        </div>
      </div>
      <div className="mt-auto grid gap-3 pt-4">
        {plan && <div className={cx("grid gap-1 rounded-xl px-3 py-2.5 text-xs", plan.tone === "ok" ? "bg-[#ecfaf1] text-success" : plan.tone === "info" ? "bg-brand-50 text-brand" : "bg-amber-50 text-amber-800")}>
          <b className="text-[13px]">{t.yourPlan}: {plan.name}</b>
          <span className="font-medium">{plan.text}</span>
          <a href={plan.renewUrl} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 font-semibold underline underline-offset-2"><Icon name="wa" size={13} />{t.renew}</a>
        </div>}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            <Link href="/me" className="flex h-10 items-center rounded-lg px-3 text-sm text-mute hover:bg-soft hover:text-ink">{t.myAccount}</Link>
            <form action={logout}><button aria-label={t.logout} title={t.logout} className="grid size-10 place-items-center rounded-lg text-mute hover:bg-soft hover:text-ink"><Icon name="out" size={17} /></button></form>
          </div>
          <LangSwitch locale={locale} align="start" />
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-e border-line bg-[#fcfdfe] lg:block">
        <div className="flex h-16 items-center px-5"><Link href="/dashboard"><Logo /></Link></div>
        <div className="h-[calc(100dvh-4rem)]">{panel}</div>
      </aside>
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-white/90 px-4 backdrop-blur lg:hidden">
        <Link href="/dashboard"><Logo size={28} /></Link>
        <button onClick={() => setOpen(true)} aria-label={t.menu} className="grid size-10 place-items-center rounded-lg text-ink hover:bg-soft"><Icon name="menu" size={22} /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/30" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-[min(85vw,300px)] bg-white shadow-pop">
            <div className="flex h-14 items-center justify-between border-b border-line px-4">
              <Logo size={28} /><button onClick={() => setOpen(false)} aria-label={t.close} className="grid size-10 place-items-center rounded-lg hover:bg-soft"><Icon name="x" size={20} /></button>
            </div>
            <div className="h-[calc(100dvh-3.5rem)] overflow-y-auto">{panel}</div>
          </div>
        </div>
      )}
    </>
  );
}

export function BizAvatar({ biz, size = 36 }: { biz: { name: string; logo: string | null; color: string }; size?: number }) {
  if (biz.logo) return <img src={biz.logo} alt="" width={size} height={size} className="shrink-0 rounded-lg border border-line object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-lg font-bold text-white" style={{ width: size, height: size, background: biz.color, fontSize: size * 0.42 }}>
      {biz.name.trim().charAt(0)}
    </span>
  );
}
