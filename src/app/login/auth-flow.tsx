"use client";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { loginWithPassword, lookupPhone, sendCode, setPassword, verifyCode } from "@/app/actions/auth";
import { DICTS, fmt, type Locale } from "@/lib/i18n";
import { Icon } from "@/components/icons";
import { Alert, btnClass, Input } from "@/components/ui";

type Step = "choose" | "phone" | "password" | "code" | "name" | "setpw";
const RESEND = 45;

export function AuthFlow({ locale, intent: intent0, next, start }: { locale: Locale; intent: string; next: string; start: "choose" | "phone" }) {
  const t = DICTS[locale];
  const router = useRouter();
  const [step, setStep] = useState<Step>(start);
  const [intent, setIntent] = useState(intent0);
  const [phone, setPhone] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [reset, setReset] = useState(false);
  const [after, setAfter] = useState("/");
  const [setupToken, setSetupToken] = useState("");
  const [devCode, setDevCode] = useState<string | undefined>();
  const [error, setError] = useState("");
  const [left, setLeft] = useState(0);
  const [pending, run] = useTransition();
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (left <= 0) return; const id = setTimeout(() => setLeft((s) => s - 1), 1000); return () => clearTimeout(id); }, [left]);
  useEffect(() => { if (step === "code") codeRef.current?.focus(); }, [step]);

  const go = (s: Step) => { setError(""); setStep(s); };
  const finish = (to: string) => { router.replace(to); router.refresh(); };

  const requestCode = (p = sentTo || phone) => run(async () => {
    setError("");
    const r = await sendCode(p, locale);
    if (!r.ok) { setError(r.error); return; }
    setSentTo(r.phone); setDevCode(r.devCode); setCode(""); setLeft(RESEND); go("code");
  });

  // phone → password (owners/admin) or a WhatsApp/SMS code (everyone else)
  const submitPhone = () => run(async () => {
    setError("");
    const r = await lookupPhone(phone, locale);
    if (!r.ok) { setError(r.error); return; }
    setSentTo(r.phone);
    if (r.method === "password") { setPw(""); go("password"); return; }
    const c = await sendCode(r.phone, locale);
    if (!c.ok) { setError(c.error); return; }
    setDevCode(c.devCode); setCode(""); setLeft(RESEND); go("code");
  });

  const submitPassword = () => run(async () => {
    setError("");
    const r = await loginWithPassword({ phone: sentTo, password: pw, next, intent, locale });
    if (!r.ok) { setError(r.error); return; }
    finish(r.redirect);
  });

  const submitCode = (c = code, n = name) => run(async () => {
    setError("");
    const r = await verifyCode({ phone: sentTo, code: c, name: n, intent, next, locale, reset });
    if (!r.ok) { setError(r.error); if (step === "code") setCode(""); return; }
    if ("needName" in r) { go("name"); return; }
    if (r.needPassword) { setAfter(r.redirect); setSetupToken(r.setupToken ?? ""); setPw(""); setPw2(""); go("setpw"); return; }
    finish(r.redirect);
  });

  const submitNewPassword = () => run(async () => {
    setError("");
    const r = await setPassword({ password: pw, confirm: pw2, locale, setupToken });
    if (!r.ok) { setError(r.error ?? ""); return; }
    finish(after);
  });

  const back = step === "phone" && start === "choose" ? () => go("choose")
    : step === "password" || step === "code" ? () => { setReset(false); go("phone"); }
    : step === "name" ? () => go("code") : null;

  return (
    <div className="grid gap-6">
      {back && (
        <button onClick={back} className="inline-flex items-center gap-2 justify-self-start text-sm font-medium text-mute hover:text-ink">
          <Icon name="chevR" size={18} />{step === "code" || step === "password" ? t.changePhone : t.back}
        </button>
      )}
      <span className="inline-flex items-center gap-2 text-sm font-medium text-brand"><span className="size-2 rounded-full bg-brand ring-4 ring-brand-100" />{t.wKicker}</span>

      {step === "choose" && (
        <>
          <H>{t.wTitle}</H>
          <div className="grid gap-5">
            <div className="grid gap-2">
              <button onClick={() => { setIntent("business"); go("phone"); }} className={btnClass("primary", "lg", "h-14 justify-between rounded-xl px-5 text-base")}>
                {t.wOpenBiz}<Icon name="chevL" size={20} stroke={2.2} />
              </button>
              <p className="text-sm text-mute">{t.wOpenBizHint}</p>
            </div>
            <div className="grid gap-2">
              <button onClick={() => { setIntent(""); go("phone"); }} className={btnClass("secondary", "lg", "h-14 justify-between rounded-xl px-5 text-base")}>
                {t.wLogin}<Icon name="chevL" size={20} stroke={2.2} />
              </button>
              <p className="text-sm text-mute">{t.wLoginHint}</p>
            </div>
          </div>
        </>
      )}

      {step === "phone" && (
        <form onSubmit={(e) => { e.preventDefault(); submitPhone(); }} className="grid gap-5">
          <div className="grid gap-2"><H>{t.phoneTitle}</H><p className="text-mute">{t.phoneSub}</p></div>
          {error && <Alert>{error}</Alert>}
          <label className="grid gap-2">
            <span className="text-sm font-semibold text-ink">{t.phoneLabel}</span>
            <div dir="ltr" className="flex h-14 items-stretch overflow-hidden rounded-xl border border-line-strong bg-white shadow-xs focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-100">
              <span className="flex items-center gap-2 border-e border-line px-4 text-[15px] font-medium text-body"><span className="text-xs text-faint">IL</span>+972</span>
              <input autoFocus type="tel" inputMode="tel" autoComplete="tel-national" name="username" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="50 123 4567"
                className="min-w-0 flex-1 px-4 text-lg tracking-wide text-ink outline-none placeholder:text-faint" required />
            </div>
          </label>
          <Primary pending={pending} disabled={phone.replace(/\D/g, "").length < 9}>{t.continue}</Primary>
        </form>
      )}

      {step === "password" && (
        <form onSubmit={(e) => { e.preventDefault(); submitPassword(); }} className="grid gap-5">
          <div className="grid gap-2"><H>{t.pwTitle}</H><p className="text-mute">{t.pwSub} <b dir="ltr" className="font-semibold text-ink">+972 {sentTo.slice(1)}</b></p></div>
          {error && <Alert>{error}</Alert>}
          <input type="hidden" name="username" autoComplete="username" value={sentTo} readOnly />
          <PasswordInput label={t.pwLabel} value={pw} onChange={setPw} autoComplete="current-password" autoFocus show={t.showPw} hide={t.hidePw} />
          <Primary pending={pending} disabled={pw.length < 1}>{t.verify}</Primary>
          <button type="button" onClick={() => { setReset(true); requestCode(sentTo); }} className="justify-self-center text-sm font-semibold text-brand hover:underline">{t.forgotPw}</button>
        </form>
      )}

      {step === "code" && (
        <form onSubmit={(e) => { e.preventDefault(); submitCode(); }} className="grid gap-5">
          <div className="grid gap-2">
            <H>{t.codeTitle}</H>
            <p className="text-mute">{t.codeSub} <b dir="ltr" className="font-semibold text-ink">+972 {sentTo.slice(1)}</b></p>
          </div>
          {devCode && <Alert tone="info">{fmt(t.devCode, { code: devCode })}</Alert>}
          {error && <Alert>{error}</Alert>}
          <label className="grid gap-2">
            <span className="text-sm font-semibold text-ink">{t.codeLabel}</span>
            <input ref={codeRef} dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} placeholder="––––––"
              onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); if (v.length === 6) submitCode(v); }}
              className="h-16 w-full rounded-xl border border-line-strong bg-white text-center text-3xl font-semibold tracking-[.5em] text-ink shadow-xs outline-none placeholder:text-faint focus:border-brand focus:ring-4 focus:ring-brand-100" />
            <span className="text-sm text-mute">{t.codeHint}</span>
          </label>
          <Primary pending={pending} disabled={code.length !== 6}>{t.verify}</Primary>
          <p className="text-center text-sm text-mute">
            {left > 0 ? <span>{fmt(t.resendIn, { s: "" })}<b className="ltr font-semibold text-ink">0:{String(left).padStart(2, "0")}</b></span>
              : <button type="button" onClick={() => requestCode()} className="font-semibold text-brand hover:underline">{t.resend}</button>}
          </p>
        </form>
      )}

      {step === "name" && (
        <form onSubmit={(e) => { e.preventDefault(); submitCode(code, name); }} className="grid gap-5">
          <div className="grid gap-2"><H>{t.nameTitle}</H><p className="text-mute">{t.nameSub}</p></div>
          {error && <Alert>{error}</Alert>}
          <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className="h-14 rounded-xl text-lg" aria-label={t.fullName} placeholder={t.fullName} />
          <Primary pending={pending} disabled={name.trim().length < 2}>{t.continue}</Primary>
        </form>
      )}

      {step === "setpw" && (
        <form onSubmit={(e) => { e.preventDefault(); submitNewPassword(); }} className="grid gap-5">
          <div className="grid gap-2"><H>{t.setPwTitle}</H><p className="text-mute">{reset ? t.resetPwSub : t.setPwSub}</p></div>
          {error && <Alert>{error}</Alert>}
          <input type="hidden" name="username" autoComplete="username" value={sentTo} readOnly />
          <PasswordInput label={t.newPw} hint={t.pwHint} value={pw} onChange={setPw} autoComplete="new-password" autoFocus show={t.showPw} hide={t.hidePw} />
          <PasswordInput label={t.confirmPw} value={pw2} onChange={setPw2} autoComplete="new-password" show={t.showPw} hide={t.hidePw} />
          <Primary pending={pending} disabled={pw.length < 8 || pw2.length < 8}>{t.savePw}</Primary>
        </form>
      )}

      <p className="inline-flex items-center justify-center gap-2 pt-2 text-sm text-mute">
        <Icon name="wa" size={17} />{t.needHelp} <a href="/contact" className="font-semibold text-ink underline underline-offset-4">{t.helpLink}</a>
      </p>
    </div>
  );
}

function H({ children }: { children: ReactNode }) {
  return <h1 className="font-[family-name:var(--font-display)] text-[30px] font-bold leading-tight sm:text-4xl">{children}</h1>;
}

function Primary({ pending, disabled, children }: { pending: boolean; disabled?: boolean; children: ReactNode }) {
  return (
    <button disabled={pending || disabled} className={btnClass("primary", "lg", "h-14 justify-between rounded-xl px-5")}>
      <span className="flex items-center gap-2">{pending && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}{children}</span>
      <Icon name="chevL" size={20} stroke={2.2} />
    </button>
  );
}

export function PasswordInput({ label, hint, value, onChange, autoComplete, autoFocus, show, hide }: {
  label: string; hint?: string; value: string; onChange: (v: string) => void; autoComplete: string; autoFocus?: boolean; show: string; hide: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="grid gap-2">
      <span className="text-sm font-semibold text-ink">{label}</span>
      <div className="flex h-14 items-stretch overflow-hidden rounded-xl border border-line-strong bg-white shadow-xs focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-100">
        <input type={visible ? "text" : "password"} dir="ltr" value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} autoFocus={autoFocus}
          className="min-w-0 flex-1 px-4 text-lg text-ink outline-none" />
        <button type="button" onClick={() => setVisible((v) => !v)} className="px-4 text-sm font-semibold text-mute hover:text-ink">{visible ? hide : show}</button>
      </div>
      {hint && <span className="text-sm text-mute">{hint}</span>}
    </label>
  );
}
