"use client";
import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteService, saveService, toggleService } from "@/app/actions/services";
import { DICTS, fmt, type Locale } from "@/lib/i18n";
import { svcName } from "@/lib/names";
import { Icon } from "@/components/icons";
import { Dialog } from "@/components/dialog";
import { Alert, Button, Card, cx, Empty, Field, Input, PageHeader } from "@/components/ui";
import { Submit } from "@/components/submit";

type S = { id: string; name: string; nameHe: string; durationMin: number; price: number; active: boolean };

export function ServicesManager({ locale, services }: { locale: Locale; services: S[] }) {
  const t = DICTS[locale];
  const [editing, setEditing] = useState<S | null | "new">(null);
  const [pending, start] = useTransition();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t.servicesTitle} sub={t.servicesSub}
        action={<Button onClick={() => setEditing("new")}><Icon name="plus" size={18} stroke={2.2} />{t.addService}</Button>} />
      {services.length === 0 ? (
        <Empty action={<Button onClick={() => setEditing("new")}><Icon name="plus" size={18} stroke={2.2} />{t.addService}</Button>}>{t.noServices}</Empty>
      ) : (
        <Card className="divide-y divide-line overflow-hidden">
          {services.map((s) => (
            <div key={s.id} className={cx("flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4", !s.active && "bg-soft")}>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <b className={cx("truncate text-[15px]", s.active ? "text-ink" : "text-mute")}>{svcName(s, locale)}</b>
                  {!s.active && <span className="rounded-full bg-soft-2 px-2 py-0.5 text-xs text-mute">{t.hidden}</span>}
                  {(!s.name || !s.nameHe) && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">{fmt(t.missingLang, { l: !s.name ? t.langAr : t.langHe })}</span>}
                </div>
                <span className="text-sm text-mute">
                  {(locale === "he" ? s.name : s.nameHe) && <span lang={locale === "he" ? "ar" : "he"}>{locale === "he" ? s.name : s.nameHe} · </span>}
                  {s.durationMin} {t.min}
                </span>
              </div>
              <b className="text-[15px] text-ink">₪{s.price}</b>
              <div className="flex gap-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(s)}>{t.edit}</Button>
                <Button variant="ghost" size="sm" disabled={pending} onClick={() => start(() => toggleService(s.id))}>{s.active ? t.hide : t.show}</Button>
                <Button variant="ghost" size="sm" aria-label={t.delete} disabled={pending} onClick={() => start(() => deleteService(s.id))} className="text-mute hover:text-danger"><Icon name="trash" size={17} /></Button>
              </div>
            </div>
          ))}
        </Card>
      )}
      <ServiceDialog locale={locale} editing={editing} onClose={() => setEditing(null)} />
    </div>
  );
}

function ServiceDialog({ locale, editing, onClose }: { locale: Locale; editing: S | null | "new"; onClose: () => void }) {
  const t = DICTS[locale];
  const [state, action] = useActionState(saveService, undefined);
  useEffect(() => { if (state?.fields?.ok) onClose(); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const s = editing && editing !== "new" ? editing : null;
  return (
    <Dialog open={editing !== null} onClose={onClose} title={s ? t.edit : t.addService} closeLabel={t.close}>
      <form key={s?.id ?? "new"} action={action} className="grid gap-4">
        {state?.error && <Alert>{state.error}</Alert>}
        <input type="hidden" name="id" value={s?.id ?? ""} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.serviceNameAr} htmlFor="s-name"><Input id="s-name" name="name" lang="ar" dir="rtl" placeholder="مثلاً: قص شعر" defaultValue={s?.name} autoFocus /></Field>
          <Field label={t.serviceNameHe} htmlFor="s-name-he"><Input id="s-name-he" name="nameHe" lang="he" dir="rtl" placeholder="למשל: תספורת" defaultValue={s?.nameHe} /></Field>
        </div>
        <p className="-mt-2 text-xs text-mute">{t.serviceNamesHint}</p>
        <div className="grid grid-cols-2 gap-4">
          <Field label={t.durationField} htmlFor="s-dur"><Input id="s-dur" name="durationMin" type="number" inputMode="numeric" min={5} step={5} defaultValue={s?.durationMin ?? 30} required /></Field>
          <Field label={t.price} htmlFor="s-price"><Input id="s-price" name="price" type="number" inputMode="numeric" min={0} defaultValue={s?.price ?? ""} required /></Field>
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Submit>{t.save}</Submit>
        </div>
      </form>
    </Dialog>
  );
}
