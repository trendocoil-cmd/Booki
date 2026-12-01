"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { createStaff, saveStaff, toggleStaff } from "@/app/actions/staff";
import { DICTS, type Locale } from "@/lib/i18n";
import { hhmm } from "@/lib/time";
import { TINT_DOT, TINTS } from "@/lib/colors";
import { Icon } from "@/components/icons";
import { Dialog } from "@/components/dialog";
import { Alert, Button, Card, cx, Field, Input, PageHeader } from "@/components/ui";
import { fmt } from "@/lib/i18n";
import { Submit } from "@/components/submit";

type H = { weekday: number; startMin: number; endMin: number; breakStartMin: number | null; breakEndMin: number | null };
type S = { id: string; name: string; phone: string; owner: boolean; joined: boolean; color: string; active: boolean; hours: H[] };

export function StaffManager({ locale, staff, limit }: { locale: Locale; staff: S[]; limit: number | null }) {
  const t = DICTS[locale];
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState("");
  const activeCount = staff.filter((m) => m.active).length;
  const full = limit != null && activeCount >= limit;
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.staffTitle} sub={t.staffSub}
        action={<Button onClick={() => setAdding(true)} disabled={full}><Icon name="plus" size={18} stroke={2.2} />{t.addStaff}</Button>} />
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-soft px-4 py-3 text-sm">
        <span className="text-body">{limit == null ? t.unlimitedStaff : limit === 1 ? t.staffLimit1 : fmt(t.staffLimitN, { n: limit })} <b dir="ltr" className="inline-block text-ink">({activeCount}{limit != null ? ` / ${limit}` : ""})</b></span>
        {full && <span className="font-medium text-mute">{t.staffLimitReached}</span>}
      </div>
      {msg && <div className="mb-4"><Alert>{msg}</Alert></div>}
      <div className="grid gap-5">{staff.map((s) => <StaffCard key={s.id} s={s} locale={locale} onError={setMsg} />)}</div>
      <AddStaff open={adding} onClose={() => setAdding(false)} locale={locale} />
    </div>
  );
}

function StaffCard({ s, locale, onError }: { s: S; locale: Locale; onError: (m: string) => void }) {
  const t = DICTS[locale];
  const [state, action] = useActionState(saveStaff, undefined);
  const [pending, start] = useTransition();
  const [on, setOn] = useState(() => Array.from({ length: 7 }, (_, d) => s.hours.some((h) => h.weekday === d)));
  const [color, setColor] = useState(s.color);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  useEffect(() => { if (state?.fields?.ok) { setSavedAt(state.fields.ok); const id = setTimeout(() => setSavedAt(null), 2000); return () => clearTimeout(id); } }, [state]);
  const hourOf = (d: number) => s.hours.find((h) => h.weekday === d);
  const [brk, setBrk] = useState(() => Array.from({ length: 7 }, (_, d) => hourOf(d)?.breakStartMin != null));
  const setBreak = (d: number, v: boolean) => setBrk((o) => o.map((x, i) => (i === d ? v : x)));
  const timeCls = "h-10 min-w-0 flex-1 rounded-md border border-line-strong bg-white px-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100 sm:h-9 sm:flex-none";

  return (
    <Card className={cx("overflow-hidden", !s.active && "opacity-70")}>
      <form action={action}>
        <input type="hidden" name="id" value={s.id} />
        <input type="hidden" name="color" value={color} />
        <div className="grid gap-4 border-b border-line bg-soft px-5 py-4 sm:grid-cols-2">
          <div><Field label={t.staffName} htmlFor={`n-${s.id}`}><Input id={`n-${s.id}`} name="name" defaultValue={s.name} required /></Field></div>
          <div>
            {s.owner ? (
              <div className="grid gap-1.5">
                <span className="text-sm font-medium text-ink">{t.phone}</span>
                <div className="flex h-11 items-center justify-between gap-2 rounded-lg border border-line bg-white/60 px-3">
                  <span dir="ltr" className="text-sm text-body">{s.phone}</span>
                  <span className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand">{t.ownerBadge}</span>
                </div>
              </div>
            ) : (
              <Field label={t.staffPhone} htmlFor={`p-${s.id}`}>
                <div className="relative">
                  <Input id={`p-${s.id}`} name="phone" type="tel" inputMode="tel" dir="ltr" defaultValue={s.phone} placeholder="050-000-0000" required className="pe-28 text-end" />
                  {s.phone && <span className={cx("absolute start-2 top-1/2 -translate-y-1/2 rounded-full px-2 py-0.5 text-[11px] font-semibold", s.joined ? "bg-[#ecfaf1] text-success" : "bg-soft text-mute")}>{s.joined ? t.staffJoined : t.staffNotJoined}</span>}
                </div>
              </Field>
            )}
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <span className="text-sm font-medium text-ink">{t.color}</span>
            <div className="flex h-11 items-center gap-1.5">
              {TINTS.map((c) => (
                <button key={c} type="button" onClick={() => setColor(c)} aria-label={c} aria-pressed={color === c}
                  className="size-7 rounded-full ring-offset-2 transition aria-pressed:ring-2" style={{ background: TINT_DOT[c], ["--tw-ring-color" as string]: TINT_DOT[c] }} />
              ))}
            </div>
          </div>
        </div>
        <div className="px-5 py-2">
          <h3 className="pb-1 pt-3 text-sm font-semibold text-mute">{t.workingHours}</h3>
          {t.days.map((day, d) => {
            const h = hourOf(d);
            return (
              <div key={d} className="grid grid-cols-[44px_minmax(0,1fr)] items-center gap-x-3 gap-y-2 border-b border-line py-2.5 last:border-b-0 sm:grid-cols-[44px_120px_minmax(0,1fr)]">
                <label className="relative inline-flex cursor-pointer">
                  <input type="checkbox" name={`on-${d}`} checked={on[d]} onChange={(e) => setOn((o) => o.map((v, i) => (i === d ? e.target.checked : v)))} className="peer sr-only" />
                  <span className="h-6 w-10 rounded-full bg-line-strong transition peer-checked:bg-brand peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100" />
                  <span className="absolute start-0.5 top-0.5 size-5 rounded-full bg-white shadow-xs transition-all peer-checked:start-[18px]" />
                </label>
                <span className={cx("text-[15px] font-medium", on[d] ? "text-ink" : "text-faint")}>{day}{!on[d] && <span className="ms-2 text-xs font-normal sm:hidden">· {t.dayOff}</span>}</span>
                {on[d] ? (
                  <div className="col-span-2 flex items-center gap-2 sm:col-span-1 sm:justify-end">
                    <input aria-label={`${day} ${t.from}`} type="time" dir="ltr" name={`start-${d}`} step={900} defaultValue={hhmm(h?.startMin ?? 540)} className="h-10 min-w-0 flex-1 rounded-md border border-line-strong bg-white px-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100 sm:h-9 sm:flex-none" />
                    <span className="text-faint">–</span>
                    <input aria-label={`${day} ${t.to}`} type="time" dir="ltr" name={`end-${d}`} step={900} defaultValue={hhmm(h?.endMin ?? 1140)} className="h-10 min-w-0 flex-1 rounded-md border border-line-strong bg-white px-2 text-sm text-ink focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100 sm:h-9 sm:flex-none" />
                  </div>
                ) : <span className="hidden text-end text-sm text-faint sm:block">{t.dayOff}</span>}
                {on[d] && (brk[d] ? (
                  <div className="col-span-2 flex flex-wrap items-center gap-2 rounded-lg bg-[repeating-linear-gradient(135deg,#f6f8fc_0_6px,#eef2f8_6px_7px)] px-2.5 py-2 sm:col-span-3 sm:ms-[56px]">
                    <input type="hidden" name={`brk-${d}`} value="on" />
                    <span className="inline-flex flex-1 items-center gap-1.5 text-sm font-semibold text-body sm:flex-none"><Icon name="clock" size={15} />{t.breakLabel}</span>
                    <div className="order-3 flex w-full items-center gap-2 sm:order-2 sm:w-auto sm:flex-1 sm:justify-end">
                      <input aria-label={`${day} ${t.breakLabel} ${t.from}`} type="time" dir="ltr" name={`bstart-${d}`} step={900} defaultValue={hhmm(h?.breakStartMin ?? 780)} className={timeCls} />
                      <span className="text-faint">–</span>
                      <input aria-label={`${day} ${t.breakLabel} ${t.to}`} type="time" dir="ltr" name={`bend-${d}`} step={900} defaultValue={hhmm(h?.breakEndMin ?? 840)} className={timeCls} />
                    </div>
                    <button type="button" onClick={() => setBreak(d, false)} aria-label={t.removeBreak} title={t.removeBreak} className="order-2 grid size-8 shrink-0 place-items-center rounded-full text-mute hover:bg-white hover:text-danger sm:order-3"><Icon name="x" size={16} /></button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setBreak(d, true)} className="col-span-2 inline-flex items-center gap-1 justify-self-start text-xs font-semibold text-brand hover:underline sm:col-span-3 sm:ms-[56px]">
                    <Icon name="plus" size={14} stroke={2.4} />{t.addBreak}
                  </button>
                ))}
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
          {s.owner ? <span /> : <Button type="button" variant="ghost" size="sm" disabled={pending} onClick={() => start(async () => { const r = await toggleStaff(s.id); onError(r?.error ?? ""); })}>{s.active ? t.deactivate : t.activate}</Button>}
          <div className="flex items-center gap-3">
            {state?.error && <span className="text-sm text-danger">{state.error}</span>}
            {savedAt && <span className="inline-flex items-center gap-1 text-sm font-medium text-success"><Icon name="check" size={16} stroke={2.4} />{t.saved}</span>}
            <Submit size="sm">{t.save}</Submit>
          </div>
        </div>
      </form>
    </Card>
  );
}

function AddStaff({ open, onClose, locale }: { open: boolean; onClose: () => void; locale: Locale }) {
  const t = DICTS[locale];
  const [state, action] = useActionState(createStaff, undefined);
  useEffect(() => { if (state?.fields?.ok) onClose(); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Dialog open={open} onClose={onClose} title={t.addStaff} closeLabel={t.close}>
      <form action={action} className="grid gap-4">
        {state?.error && <Alert>{state.error}</Alert>}
        <Field label={t.staffName} htmlFor="new-staff"><Input id="new-staff" name="name" required autoFocus defaultValue={state?.fields?.name} /></Field>
        <Field label={t.staffPhone} htmlFor="new-staff-phone" hint={t.staffPhoneHint}><Input id="new-staff-phone" name="phone" type="tel" inputMode="tel" dir="ltr" placeholder="050-000-0000" required className="text-end" defaultValue={state?.fields?.phone} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button><Submit>{t.add}</Submit></div>
      </form>
    </Dialog>
  );
}
