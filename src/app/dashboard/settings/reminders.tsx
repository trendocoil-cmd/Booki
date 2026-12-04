"use client";
import { useState, useTransition } from "react";
import { saveReminders } from "@/app/actions/business";
import { DICTS, fmt, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { Alert, btnClass, Card } from "@/components/ui";

type V = { notifyOnBook: boolean; remindHours: number; autoRelease: boolean; releaseHours: number };

export function RemindersCard({ locale, initial, used, quota, testMode, pro, upgradeUrl }: { locale: Locale; initial: V; used: number; quota: number; testMode: boolean; pro: boolean; upgradeUrl: string }) {
  const t = DICTS[locale];
  const [v, setV] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, run] = useTransition();
  const set = <K extends keyof V>(k: K, x: V[K]) => { setV((o) => ({ ...o, [k]: x })); setMsg(null); };
  const save = () => run(async () => {
    const r = await saveReminders(v);
    setMsg(r.ok ? { ok: true, text: t.saved } : { ok: false, text: r.error ?? "" });
  });
  const pct = Math.min(100, Math.round((used / quota) * 100));
  const remindOpts: [number, string][] = [[0, t.remNone], [2, fmt(t.remH, { n: 2 })], [3, fmt(t.remH, { n: 3 })], [6, fmt(t.remH, { n: 6 })], [12, fmt(t.remH, { n: 12 })], [24, t.rem24], [48, t.rem48]];
  const releaseOpts = [1, 2, 3, 6, 12].filter((h) => h < v.remindHours);
  const select = "h-11 rounded-lg border border-line-strong bg-white px-3 text-sm text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100";

  return (
    <div className="mx-auto mt-6 max-w-6xl">
      <Card className="grid gap-5 p-5 sm:p-6 xl:max-w-[calc(100%-404px)]">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-[#e9f9ef] text-[#1f9d55]"><Icon name="wa" size={21} /></span>
          <div><h2 className="text-lg font-semibold">{t.remTitle}</h2><p className="text-sm text-mute">{t.remSub}</p></div>
        </div>
        {testMode && <Alert tone="info">{t.remTestMode}</Alert>}

        <Toggle on={v.notifyOnBook} onChange={(x) => set("notifyOnBook", x)} title={t.remOnBook} hint={t.remOnBookHint} />

        {!pro && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-brand-100 bg-brand-50 p-4">
            <div className="grid gap-0.5"><b className="text-[15px] text-ink">{t.remProTitle}</b><p className="text-sm text-body">{t.remProHint}</p></div>
            <a href={upgradeUrl} target="_blank" rel="noopener noreferrer" className={btnClass("primary", "sm")}>{t.remProCta}</a>
          </div>
        )}

        {pro && <label className="flex flex-wrap items-center justify-between gap-3">
          <b className="text-[15px] text-ink">{t.remWhen}</b>
          <select className={select} value={v.remindHours} onChange={(e) => { const h = Number(e.target.value); setV((o) => ({ ...o, remindHours: h, autoRelease: h > 0 && o.autoRelease, releaseHours: o.releaseHours < h ? o.releaseHours : ([1, 2, 3, 6, 12].filter((x) => x < h).pop() ?? 1) })); setMsg(null); }}>
            {remindOpts.map(([h, l]) => <option key={h} value={h}>{l}</option>)}
          </select>
        </label>}

        {pro && v.remindHours > 0 && (
          <div className="grid gap-3 rounded-2xl bg-soft p-4">
            <Toggle on={v.autoRelease} onChange={(x) => set("autoRelease", x)} title={t.remRelease} hint={fmt(t.remReleaseHint, { n: v.releaseHours })} />
            {v.autoRelease && (
              <label className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <span className="text-sm font-medium text-body">{t.remReleaseAt}</span>
                <select className={select} value={v.releaseHours} onChange={(e) => set("releaseHours", Number(e.target.value))}>
                  {releaseOpts.map((h) => <option key={h} value={h}>{fmt(t.remH, { n: h })}</option>)}
                </select>
              </label>
            )}
          </div>
        )}

        <div className="grid gap-2">
          <div className="flex items-center justify-between text-sm"><span className="text-mute">{t.remUsage}</span><b dir="ltr" className="text-ink">{used.toLocaleString("en")} / {quota.toLocaleString("en")}</b></div>
          <div className="h-2 overflow-hidden rounded-full bg-line"><div className={pct >= 100 ? "h-full bg-danger" : pct > 80 ? "h-full bg-amber-500" : "h-full bg-brand"} style={{ width: `${pct}%` }} /></div>
          {pct >= 100 && <p className="text-sm text-danger">{t.remQuotaFull}</p>}
        </div>

        {msg && <Alert tone={msg.ok ? "info" : "error"}>{msg.text}</Alert>}
        <button onClick={save} disabled={pending} className={btnClass("primary", "md", "justify-self-start")}>{t.save}</button>
      </Card>
    </div>
  );
}

function Toggle({ on, onChange, title, hint }: { on: boolean; onChange: (v: boolean) => void; title: string; hint: string }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span className="grid gap-0.5"><b className="text-[15px] text-ink">{title}</b><span className="text-sm text-mute">{hint}</span></span>
      <span className="relative mt-0.5 shrink-0">
        <input type="checkbox" className="peer sr-only" checked={on} onChange={(e) => onChange(e.target.checked)} />
        <span className="block h-6 w-11 rounded-full bg-line-strong transition peer-checked:bg-brand peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100" />
        <span className="absolute start-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-all peer-checked:start-[22px]" />
      </span>
    </label>
  );
}
