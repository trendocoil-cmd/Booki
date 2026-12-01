"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cancelByToken, confirmByToken } from "@/app/actions/confirm";
import { DICTS, type Locale } from "@/lib/i18n";

export function VisitActions({ token, locale, confirmed, canCancel }: { token: string; locale: Locale; confirmed: boolean; canCancel: boolean }) {
  const t = DICTS[locale];
  const router = useRouter();
  const [pending, run] = useTransition();
  const [sure, setSure] = useState(false);
  const [msg, setMsg] = useState("");

  const confirm = () => run(async () => { await confirmByToken(token); router.refresh(); });
  const cancel = () => run(async () => {
    const r = await cancelByToken(token);
    if (r === "late") { setMsg(t.cTooLate); setSure(false); return; }
    router.refresh();
  });

  return (
    <div className="grid gap-3">
      {confirmed ? (
        <p className="rounded-2xl bg-[#ecfaf1] px-4 py-3.5 text-center font-semibold text-success">{t.cConfirmed}</p>
      ) : (
        <button onClick={confirm} disabled={pending} className="inline-flex h-14 items-center justify-center gap-2 rounded-2xl bg-brand text-base font-bold text-white shadow-[0_14px_28px_-14px_var(--color-brand)] transition hover:bg-brand-hover disabled:opacity-60">
          {pending && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />}{t.cConfirm}
        </button>
      )}
      {msg && <p role="alert" className="rounded-xl bg-amber-50 px-4 py-3 text-center text-sm text-amber-800">{msg}</p>}
      {canCancel && !sure && (
        <button onClick={() => setSure(true)} className="h-12 rounded-2xl text-sm font-semibold text-mute transition hover:bg-white hover:text-danger">{t.cCancel}</button>
      )}
      {!canCancel && !confirmed && !msg && <p className="text-center text-xs text-mute">{t.cTooLate}</p>}
      {sure && (
        <div className="grid gap-3 rounded-2xl border border-line bg-white p-4 text-center">
          <b className="text-ink">{t.cCancelSure}</b>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setSure(false)} className="h-11 rounded-xl border border-line-strong font-semibold text-ink">{t.cKeep}</button>
            <button onClick={cancel} disabled={pending} className="h-11 rounded-xl bg-danger font-semibold text-white disabled:opacity-60">{t.cCancelYes}</button>
          </div>
        </div>
      )}
    </div>
  );
}
