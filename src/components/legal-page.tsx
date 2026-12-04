import Link from "next/link";
import type { ReactNode } from "react";
import { DICTS, fmt, type Locale } from "@/lib/i18n";
import { SITE } from "@/lib/site";
import { formatDate } from "@/lib/time";
import type { LegalDoc } from "@/lib/legal";
import { LangSwitch } from "./lang-switch";
import { Logo } from "./ui";

// Fragments dropped when the optional company id / address are not set.
const OPTIONAL = [
  [/\s*\((?:رقم )?\{id\}\)/g, () => !SITE.companyId],
  [/[،,]\s*(?:العنوان|כתובת):\s*\{address\}/g, () => !SITE.address],
  [/ · \{address\}/g, () => !SITE.address],
] as const;

const fill = (s: string) => OPTIONAL.reduce((acc, [re, skip]) => (skip() ? acc.replace(re, "") : acc), s).replace(/\{(legal|id|address|email|phone|court)\}/g, (_, k) =>
  ({ legal: SITE.legalName, id: SITE.companyId, address: SITE.address, email: SITE.email, phone: SITE.phone, court: SITE.courtCity } as Record<string, string>)[k]);

export function SiteShell({ locale, children }: { locale: Locale; children: ReactNode }) {
  const t = DICTS[locale];
  return (
    <div className="min-h-dvh bg-white">
      <header className="sticky top-0 z-20 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          {/* plain <a>: "/" is the static landing page; a client-side <Link> to it shows 404 */}
          <a href="/"><Logo /></a>
          <LangSwitch locale={locale} />
        </div>
      </header>
      {children}
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-mute sm:px-6">
          <span>© 2026 {SITE.brand}</span>
          <nav className="flex flex-wrap gap-5">
            <Link href="/privacy" className="hover:text-ink">{t.privacy}</Link>
            <Link href="/terms" className="hover:text-ink">{t.terms}</Link>
            <Link href="/contact" className="hover:text-ink">{t.contactTitle}</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}

export function LegalPage({ locale, doc }: { locale: Locale; doc: LegalDoc }) {
  const t = DICTS[locale];
  return (
    <SiteShell locale={locale}>
      <main className="mx-auto max-w-3xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <p className="text-sm font-medium text-brand">{SITE.brand}</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-[34px] font-bold leading-tight sm:text-[44px]">{doc.title}</h1>
        <p className="mt-2 text-sm text-mute">{fmt(t.legalUpdated, { d: formatDate(SITE.updated, locale, { day: "numeric", month: "long", year: "numeric" }) })}</p>
        <p className="mt-6 text-[17px] leading-relaxed text-body">{fill(doc.intro)}</p>

        <nav aria-label={t.legalToc} className="mt-8 rounded-2xl bg-[var(--color-surface)] p-5">
          <b className="text-sm text-ink">{t.legalToc}</b>
          <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-sm sm:grid-cols-2">
            {doc.sections.map((s, i) => <li key={i}><a href={`#s${i + 1}`} className="text-body hover:text-brand hover:underline">{i + 1}. {s.h}</a></li>)}
          </ol>
        </nav>

        <div className="mt-10 grid gap-9">
          {doc.sections.map((s, i) => (
            <section key={i} id={`s${i + 1}`} className="scroll-mt-24">
              <h2 className="flex items-baseline gap-3 text-xl font-bold"><span className="text-sm font-semibold text-faint tabular-nums">{String(i + 1).padStart(2, "0")}</span>{s.h}</h2>
              {s.p?.map((x, k) => <p key={k} className="mt-3 leading-relaxed text-body">{fill(x)}</p>)}
              {s.list && (
                <ul className="mt-3 grid gap-2.5">
                  {s.list.map((x, k) => <li key={k} className="relative ps-5 leading-relaxed text-body before:absolute before:start-0 before:top-[0.7em] before:size-1.5 before:rounded-full before:bg-brand">{fill(x)}</li>)}
                </ul>
              )}
            </section>
          ))}
        </div>
        <p className="mt-12 rounded-2xl border border-line px-5 py-4 text-sm text-mute">{t.legalNote} <Link href="/contact" className="font-semibold text-brand hover:underline">{t.contactTitle}</Link></p>
      </main>
    </SiteShell>
  );
}
