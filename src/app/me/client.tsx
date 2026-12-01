"use client";
import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { cancelMyBooking, searchBusinesses } from "@/app/actions/me";
import { DICTS, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { BizAvatar } from "@/components/dash-nav";
import { Button } from "@/components/ui";

type Hit = Awaited<ReturnType<typeof searchBusinesses>>[number];

export function BusinessSearch({ locale }: { locale: Locale }) {
  const t = DICTS[locale];
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setHits(null); return; }
    const id = setTimeout(async () => setHits(await searchBusinesses(q)), 250);
    return () => clearTimeout(id);
  }, [q]);
  return (
    <div className="relative mx-auto w-full max-w-xl text-start">
      <Icon name="search" size={20} className="pointer-events-none absolute start-4 top-[26px] -translate-y-1/2 text-faint" />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.searchBiz} aria-label={t.searchBiz}
        className="h-[52px] w-full rounded-full border border-line-strong bg-white ps-12 pe-4 text-base shadow-xs outline-none placeholder:text-faint focus:border-brand focus:ring-4 focus:ring-brand-100" />
      {hits && (
        <div className="mt-2 grid gap-1 rounded-2xl border border-line bg-white p-2 shadow-pop">
          {hits.length === 0 ? <p className="px-3 py-4 text-center text-sm text-mute">{t.noResults}</p> : hits.map((h) => (
            <Link key={h.slug} href={`/${h.slug}`} className="flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-soft">
              <BizAvatar biz={h} size={40} />
              <div className="min-w-0"><b className="block truncate text-ink">{h.name}</b><span className="text-sm text-mute">{h.city}</span></div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function CancelButton({ id, locale }: { id: string; locale: Locale }) {
  const t = DICTS[locale];
  const [ask, setAsk] = useState(false);
  const [msg, setMsg] = useState("");
  const [pending, start] = useTransition();
  if (msg) return <span className="self-center text-sm text-danger">{msg}</span>;
  if (!ask) return <Button variant="ghost" size="sm" onClick={() => setAsk(true)} className="text-mute hover:text-danger">{t.cancelMine}</Button>;
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span className="text-sm text-ink">{t.cancelConfirm}</span>
      <Button variant="danger" size="sm" disabled={pending} onClick={() => start(async () => { const r = await cancelMyBooking(id); if (!r.ok) setMsg(r.reason === "late" ? t.tooLateCancel : t.expiredCode); })}>{t.yesCancel}</Button>
      <Button variant="ghost" size="sm" onClick={() => setAsk(false)}>{t.keep}</Button>
    </span>
  );
}
