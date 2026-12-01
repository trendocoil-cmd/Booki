"use client";
import { useState, useTransition } from "react";
import { changePassword } from "@/app/actions/auth";
import { PasswordInput } from "@/app/login/auth-flow";
import { DICTS, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { Alert, btnClass, Card } from "@/components/ui";

export function SecurityCard({ locale, hasPassword, phone, wide }: { locale: Locale; hasPassword: boolean; phone: string; wide?: boolean }) {
  const t = DICTS[locale];
  const [cur, setCur] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, run] = useTransition();

  const submit = () => run(async () => {
    setMsg(null);
    const r = await changePassword({ current: cur, password: pw, confirm: pw2, locale });
    if (!r.ok) { setMsg({ ok: false, text: r.error ?? "" }); return; }
    setCur(""); setPw(""); setPw2("");
    setMsg({ ok: true, text: t.pwChanged });
  });

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className={wide ? "" : "mx-auto mt-6 max-w-6xl"}>
      <Card className={"grid gap-5 p-5 sm:p-6" + (wide ? "" : " xl:max-w-[calc(100%-404px)]")}>
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand"><Icon name="lock" size={20} /></span>
          <div><h2 className="text-lg font-semibold">{t.security}</h2><p className="text-sm text-mute">{t.changePw}</p></div>
        </div>
        {msg && <Alert tone={msg.ok ? "info" : "error"}>{msg.text}</Alert>}
        <input type="hidden" name="username" autoComplete="username" value={phone} readOnly />
        <div className="grid items-start gap-4 sm:grid-cols-3">
          {hasPassword && <PasswordInput label={t.currentPw} value={cur} onChange={setCur} autoComplete="current-password" show={t.showPw} hide={t.hidePw} />}
          <PasswordInput label={t.newPw} hint={t.pwHint} value={pw} onChange={setPw} autoComplete="new-password" show={t.showPw} hide={t.hidePw} />
          <PasswordInput label={t.confirmPw} value={pw2} onChange={setPw2} autoComplete="new-password" show={t.showPw} hide={t.hidePw} />
        </div>
        <button disabled={pending || pw.length < 8 || (hasPassword && !cur)} className={btnClass("primary", "md", "justify-self-start")}>{t.savePw}</button>
      </Card>
    </form>
  );
}
