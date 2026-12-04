"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { adminCreateBusiness, adminExtendTrial, adminRecordPayment, adminSetExtraStaff, adminSetPlan, adminToggleContact, adminToggleStatus } from "@/app/actions/admin";
import { DICTS, fmt, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { Dialog } from "@/components/dialog";
import { Alert, Button, Field, Input, Select } from "@/components/ui";

export function AdminSearch({ placeholder, defaultValue }: { placeholder: string; defaultValue: string }) {
  const router = useRouter();
  return (
    <form onSubmit={(e) => { e.preventDefault(); const q = new FormData(e.currentTarget).get("q"); router.push(`/admin${q ? `?q=${encodeURIComponent(String(q))}` : ""}`); }} className="relative w-full min-w-0 sm:w-72">
      <Icon name="search" size={17} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-faint" />
      <input name="q" defaultValue={defaultValue} placeholder={placeholder} aria-label={placeholder}
        className="h-10 w-full rounded-lg border border-line-strong bg-white ps-9 pe-3 text-sm outline-none placeholder:text-faint focus:border-brand focus:ring-4 focus:ring-brand-100" />
    </form>
  );
}

export function PlanCell({ id, plan, extra, price, labels }: { id: string; plan: string; extra: number; price: number; labels: Record<string, string> }) {
  const [pending, start] = useTransition();
  const [paused, setPaused] = useState(0);
  const run = (fn: () => Promise<number>) => start(async () => setPaused(await fn()));
  return (
    <div className="grid gap-1.5">
      <div className="flex items-center gap-2">
        <select defaultValue={plan} disabled={pending} onChange={(e) => { const v = e.target.value; run(() => adminSetPlan(id, v)); }} aria-label="plan"
          className="h-9 rounded-lg border border-line-strong bg-white px-2 text-sm text-ink outline-none focus:border-brand">
          {(["basic", "pro", "business"] as const).map((k) => <option key={k} value={k}>{labels[k]}</option>)}
        </select>
        <span className="text-xs font-semibold tabular-nums text-mute">₪{price}</span>
      </div>
      {plan === "pro" && (
        <label className="flex items-center gap-2 text-xs text-mute">{labels.extra}
          <input type="number" min={0} max={50} defaultValue={extra} disabled={pending} onBlur={(e) => Number(e.target.value) !== extra && run(() => adminSetExtraStaff(id, Number(e.target.value)))}
            className="h-7 w-14 rounded-md border border-line-strong px-1.5 text-center text-ink outline-none focus:border-brand" />
        </label>
      )}
      {paused > 0 && <span role="status" className="text-xs font-semibold text-[#b45309]">{labels.paused.replace("{n}", String(paused))}</span>}
    </div>
  );
}

export function AdminActions({ id, name, status, monthly, locale }: { id: string; name: string; status: string; monthly: number; locale: Locale }) {
  const t = DICTS[locale];
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [months, setMonths] = useState(1);
  const [amount, setAmount] = useState(monthly);
  const [note, setNote] = useState("");
  return (
    <div className="flex flex-wrap gap-1.5 md:flex-nowrap md:justify-end">
      <button disabled={pending} onClick={() => { setMonths(1); setAmount(monthly); setNote(""); setOpen(true); }} className="h-8 whitespace-nowrap rounded-md bg-ink px-2.5 text-xs font-semibold text-white hover:bg-ink/90 disabled:opacity-50">{t.admActivateSub}</button>
      <button disabled={pending} onClick={() => start(() => adminExtendTrial(id))} className="h-8 whitespace-nowrap rounded-md border border-line-strong bg-white px-2.5 text-xs font-semibold text-ink hover:border-faint disabled:opacity-50">{t.admExtend}</button>
      <button disabled={pending} onClick={() => start(() => adminToggleStatus(id))}
        className={status === "active" ? "h-8 rounded-md border border-red-200 bg-white px-2.5 text-xs font-semibold text-danger hover:bg-red-50 disabled:opacity-50" : "h-8 rounded-md bg-success px-2.5 text-xs font-semibold text-white disabled:opacity-50"}>
        {status === "active" ? t.admSuspend : t.admActivate}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title={`${t.admActivateSub} · ${name}`} closeLabel={t.close}>
        <form onSubmit={(e) => { e.preventDefault(); start(async () => { await adminRecordPayment({ businessId: id, months, amount, note }); setOpen(false); }); }} className="grid gap-4 text-start">
          <div className="grid grid-cols-2 gap-4">
            <Field label={t.admMonths} htmlFor={`m-${id}`}>
              <Select id={`m-${id}`} value={months} onChange={(e) => { const m = Number(e.target.value); setMonths(m); setAmount(monthly * m); }}>
                {[1, 2, 3, 6, 12].map((m) => <option key={m} value={m}>{m}</option>)}
              </Select>
            </Field>
            <Field label={t.admAmount} htmlFor={`a-${id}`}><Input id={`a-${id}`} type="number" min={0} value={amount} onChange={(e) => setAmount(Number(e.target.value))} /></Field>
          </div>
          <Field label={t.admNote} htmlFor={`n-${id}`}><Input id={`n-${id}`} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>{t.cancel}</Button><Button type="submit" disabled={pending}>{t.admConfirmPay}</Button></div>
        </form>
      </Dialog>
    </div>
  );
}

export function ContactToggle({ id, handled, label }: { id: string; handled: boolean; label: string }) {
  const [pending, start] = useTransition();
  return (
    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-mute">
      <input type="checkbox" checked={handled} disabled={pending} onChange={() => start(() => adminToggleContact(id))} className="size-4 accent-[var(--color-brand)]" />{label}
    </label>
  );
}

const EMPTY_BIZ = { ownerName: "", ownerPhone: "", name: "", nameHe: "", slug: "", phone: "", city: "", cityHe: "", locale: "ar" };

/** "Add business": opens a business on a free trial for an owner, who then signs in with their own phone. */
export function AddBusiness({ locale, trialDays }: { locale: Locale; trialDays: number }) {
  const t = DICTS[locale];
  const [pending, start] = useTransition();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(EMPTY_BIZ);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof EMPTY_BIZ) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: k === "slug" ? e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") : e.target.value }));
  const err = (k: string) => (error?.field === k ? error.msg : undefined);
  const reset = () => { setF(EMPTY_BIZ); setError(null); setDone(false); };
  return (
    <>
      <Button size="sm" className="h-10 shrink-0 gap-1.5 whitespace-nowrap" onClick={() => { reset(); setOpen(true); }}><Icon name="plus" size={16} />{t.admAddBiz}</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title={t.admAddBiz} closeLabel={t.close}>
        {done ? (
          <div className="grid gap-4 text-start">
            <Alert tone="info">{fmt(t.admBizAdded, { n: trialDays })}</Alert>
            <div className="flex justify-end gap-2"><Button variant="secondary" onClick={reset}>{t.admAddBiz}</Button><Button onClick={() => setOpen(false)}>{t.close}</Button></div>
          </div>
        ) : (
          <form noValidate onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await adminCreateBusiness(f); if (r.ok) setDone(true); else setError({ msg: r.error, field: r.field }); }); }} className="grid gap-5 text-start">
            {error && !error.field && <Alert>{error.msg}</Alert>}
            <div className="grid gap-3">
              <div className="grid gap-0.5"><h3 className="text-sm font-semibold text-ink">{t.admOwnerSec}</h3><p className="text-xs text-mute">{t.admOwnerPhoneHint}</p></div>
              <div className="grid items-start gap-3 sm:grid-cols-2">
                <Field label={t.admOwnerName} htmlFor="ab-on" error={err("ownerName")}><Input id="ab-on" value={f.ownerName} onChange={set("ownerName")} /></Field>
                <Field label={t.admOwnerPhone} htmlFor="ab-op" error={err("ownerPhone")}><Input id="ab-op" type="tel" dir="ltr" inputMode="tel" placeholder="050-000-0000" value={f.ownerPhone} onChange={set("ownerPhone")} /></Field>
              </div>
            </div>
            <div className="grid gap-3 border-t border-line pt-5">
              <h3 className="text-sm font-semibold text-ink">{t.admBizSec}</h3>
              <div className="grid items-start gap-3 sm:grid-cols-2">
                <Field label={t.bizNameAr} htmlFor="ab-n" error={err("name")}><Input id="ab-n" lang="ar" placeholder="صالون أحمد" value={f.name} onChange={set("name")} /></Field>
                <Field label={t.bizNameHe} htmlFor="ab-nh"><Input id="ab-nh" lang="he" placeholder="מספרת אחמד" value={f.nameHe} onChange={set("nameHe")} /></Field>
              </div>
              <Field label={t.slugLabel} htmlFor="ab-s" error={err("slug")}>
                <div dir="ltr" className="flex h-11 items-stretch overflow-hidden rounded-lg border border-line-strong bg-white shadow-xs focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-100">
                  <span className="grid place-items-center border-e border-line bg-soft px-3 text-sm text-mute">booki.co.il/</span>
                  <input id="ab-s" value={f.slug} onChange={set("slug")} placeholder="salon-ahmad" autoCapitalize="none" spellCheck={false} className="min-w-0 flex-1 px-3 text-base text-ink outline-none placeholder:text-faint" />
                </div>
              </Field>
              <div className="grid items-start gap-3 sm:grid-cols-2">
                <Field label={t.phone} htmlFor="ab-p" error={err("phone")}><Input id="ab-p" type="tel" dir={f.phone ? "ltr" : undefined} inputMode="tel" placeholder={t.admBizPhoneHint} value={f.phone} onChange={set("phone")} /></Field>
                <Field label={t.admBizLang} htmlFor="ab-l"><Select id="ab-l" value={f.locale} onChange={set("locale")}><option value="ar">العربية</option><option value="he">עברית</option></Select></Field>
              </div>
              <div className="grid items-start gap-3 sm:grid-cols-2">
                <Field label={t.cityAr} htmlFor="ab-c"><Input id="ab-c" lang="ar" placeholder="الناصرة" value={f.city} onChange={set("city")} /></Field>
                <Field label={t.cityHe} htmlFor="ab-ch"><Input id="ab-ch" lang="he" placeholder="נצרת" value={f.cityHe} onChange={set("cityHe")} /></Field>
              </div>
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-4"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>{t.cancel}</Button><Button type="submit" disabled={pending}>{pending ? "…" : t.admAddBiz}</Button></div>
          </form>
        )}
      </Dialog>
    </>
  );
}
