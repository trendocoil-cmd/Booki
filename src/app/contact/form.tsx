"use client";
import { useState, useTransition } from "react";
import { sendContact } from "@/app/actions/contact";
import { DICTS, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { Alert, btnClass, cx, Field, Input, Textarea } from "@/components/ui";

export function ContactForm({ locale }: { locale: Locale }) {
  const t = DICTS[locale];
  const [topic, setTopic] = useState(0);
  const [state, setState] = useState<{ ok: boolean; error?: string; field?: string } | null>(null);
  const [pending, start] = useTransition();
  if (state?.ok) return (
    <div className="grid justify-items-center gap-3 rounded-3xl border border-line bg-[var(--color-surface)] p-10 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-[#ecfaf1] text-success"><Icon name="check" size={28} stroke={2.6} /></span>
      <p className="text-lg font-semibold text-ink">{t.contactSent}</p>
    </div>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); start(async () => setState(await sendContact({ name: String(f.get("name")), phone: String(f.get("phone")), email: String(f.get("email") ?? ""), body: String(f.get("body")), topic, locale }))); }}
      className="grid gap-4 rounded-3xl border border-line bg-[var(--color-surface)] p-5 sm:p-7">
      <h2 className="text-xl font-bold">{t.contactFormTitle}</h2>
      {state?.error && <Alert>{state.error}</Alert>}
      <div className="grid gap-2">
        <span className="text-sm font-medium text-ink">{t.topic}</span>
        <div className="flex flex-wrap gap-2">
          {t.topics.map((x, i) => (
            <button type="button" key={x} aria-pressed={topic === i} onClick={() => setTopic(i)}
              className={cx("h-10 rounded-full border px-4 text-sm font-semibold transition", topic === i ? "border-brand bg-brand text-white" : "border-line-strong bg-white text-body")}>{x}</button>
          ))}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.fullName} htmlFor="c-name"><Input id="c-name" name="name" autoComplete="name" required aria-invalid={state?.field === "name"} /></Field>
        <Field label={t.phoneNumber} htmlFor="c-phone"><Input id="c-phone" name="phone" type="tel" inputMode="tel" dir="ltr" autoComplete="tel" placeholder="050-000-0000" required aria-invalid={state?.field === "phone"} className="text-end" /></Field>
      </div>
      <Field label={t.emailOptional} htmlFor="c-email"><Input id="c-email" name="email" type="email" dir="ltr" autoComplete="email" aria-invalid={state?.field === "email"} className="text-end" /></Field>
      <Field label={t.messageL} htmlFor="c-body"><Textarea id="c-body" name="body" rows={5} required maxLength={2000} aria-invalid={state?.field === "body"} /></Field>
      <button disabled={pending} className={btnClass("primary", "lg", "rounded-xl")}>{pending && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}{t.send}</button>
    </form>
  );
}
