"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setLanguage } from "@/app/actions/lang";
import { Icon } from "./icons";
import type { Locale } from "@/lib/i18n";

const NAMES: Record<Locale, [string, string]> = { ar: ["العربية", "AR"], he: ["עברית", "HE"] };

/** Globe key (like the macOS fn/globe key) that opens a language menu. */
export function LangSwitch({ locale, align = "end" }: { locale: Locale; align?: "start" | "end" }) {
  const [open, setOpen] = useState(false);
  const [, start] = useTransition();
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDoc); document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDoc); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const choose = (l: Locale) => {
    setOpen(false);
    if (l === locale) return;
    start(async () => { await setLanguage(l); document.documentElement.lang = l; router.refresh(); });
  };

  return (
    <div ref={box} className="relative">
      <button
        type="button" aria-haspopup="menu" aria-expanded={open} aria-label="Language / שפה / اللغة"
        onClick={() => setOpen((o) => !o)}
        className="grid size-[38px] place-items-center rounded-[9px] border border-line-strong bg-gradient-to-b from-white to-[#f7f8fb] text-body shadow-[0_1px_0_#d7dce6,0_2px_0_#e9ecf2,inset_0_1px_0_#fff] transition active:translate-y-[1.5px] active:shadow-none aria-expanded:translate-y-[1.5px] aria-expanded:bg-[#f3f5f9] aria-expanded:shadow-[inset_0_1px_2px_rgb(15_23_42/.08)] hover:text-ink"
      >
        <Icon name="globe" size={19} stroke={1.7} />
      </button>
      {open && (
        <div role="menu" className={`absolute top-[calc(100%+8px)] z-50 grid min-w-44 rounded-xl border border-line bg-white p-1.5 shadow-pop ${align === "end" ? "end-0" : "start-0"}`}>
          {(Object.keys(NAMES) as Locale[]).map((l) => (
            <button key={l} role="menuitemradio" aria-checked={l === locale} onClick={() => choose(l)}
              className="flex h-10 items-center justify-between gap-3 rounded-lg px-3 text-start text-[15px] font-medium text-body hover:bg-soft aria-checked:font-semibold aria-checked:text-brand">
              <span lang={l}>{NAMES[l][0]}<small className="ms-1.5 text-xs font-normal text-faint">{NAMES[l][1]}</small></span>
              {l === locale && <Icon name="check" size={16} stroke={2.4} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
