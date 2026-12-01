"use client";
import { useActionState, useState } from "react";
import { createBusiness } from "@/app/actions/business";
import { DICTS, type Locale } from "@/lib/i18n";
import { Alert, Field, Input } from "@/components/ui";
import { Submit } from "@/components/submit";

export function OnboardingForm({ locale }: { locale: Locale }) {
  const t = DICTS[locale];
  const [state, action] = useActionState(createBusiness, undefined);
  const [slug, setSlug] = useState(state?.fields?.slug ?? "");
  return (
    <form action={action} className="grid gap-4" noValidate>
      {state?.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.bizNameAr} htmlFor="name"><Input id="name" name="name" lang="ar" placeholder="صالون أحمد" defaultValue={state?.fields?.name} /></Field>
        <Field label={t.bizNameHe} htmlFor="nameHe"><Input id="nameHe" name="nameHe" lang="he" placeholder="מספרת אחמד" defaultValue={state?.fields?.nameHe} /></Field>
      </div>
      <p className="-mt-2 text-xs text-mute">{t.bizNamesHint}</p>
      <Field label={t.slugLabel} htmlFor="slug" hint={t.slugHint}>
        <div dir="ltr" className="flex h-11 items-stretch overflow-hidden rounded-lg border border-line-strong bg-white shadow-xs focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-100">
          <span className="grid place-items-center border-e border-line bg-soft px-3 text-sm text-mute">booki.co.il/</span>
          <input id="slug" name="slug" required value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
            placeholder="salon-ahmad" className="min-w-0 flex-1 px-3 text-base text-ink outline-none placeholder:text-faint" autoCapitalize="none" spellCheck={false} />
        </div>
      </Field>
      <Field label={t.phone} htmlFor="phone"><Input id="phone" name="phone" type="tel" dir="ltr" inputMode="tel" placeholder="050-000-0000" required defaultValue={state?.fields?.phone} /></Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.cityAr} htmlFor="city"><Input id="city" name="city" lang="ar" placeholder="الناصرة" defaultValue={state?.fields?.city} /></Field>
        <Field label={t.cityHe} htmlFor="cityHe"><Input id="cityHe" name="cityHe" lang="he" placeholder="נצרת" defaultValue={state?.fields?.cityHe} /></Field>
      </div>
      <Submit size="lg" className="mt-2 w-full">{t.obSubmit}</Submit>
    </form>
  );
}
