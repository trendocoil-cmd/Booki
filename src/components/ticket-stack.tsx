"use client";
import { useEffect, useState } from "react";
import { DICTS, type Locale } from "@/lib/i18n";
import { cx } from "./ui";

const LOOK = [
  { color: "#4361ee", glyph: "M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12", time: "09:30", no: "A12" },
  { color: "#db2777", glyph: "M9.5 3h5v5h-5zM7 11.5A2.5 2.5 0 0 1 9.5 9h5a2.5 2.5 0 0 1 2.5 2.5V19a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2z", time: "11:15", no: "N07" },
  { color: "#0f766e", glyph: "M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11", time: "17:00", no: "F31" },
  { color: "#7c3aed", glyph: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z", time: "13:45", no: "C04" },
];

/** Welcome-screen illustration: a stack of turn tickets that shuffles, one business type at a time. */
export function TicketStack({ locale, className = "" }: { locale: Locale; className?: string }) {
  const t = DICTS[locale];
  const n = LOOK.length;
  const [top, setTop] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      setLeaving(true);
      setTimeout(() => { setTop((x) => (x + 1) % n); setLeaving(false); }, 420);
    }, 3200);
    return () => clearInterval(id);
  }, [n]);

  return (
    <div className={cx("relative isolate overflow-hidden bg-[#f6f7fb]", className)}>
      <div aria-hidden className="absolute -top-24 end-[-10%] size-[420px] rounded-full opacity-50 blur-3xl transition-colors duration-700" style={{ background: LOOK[top].color + "33" }} />
      <div aria-hidden className="absolute -bottom-32 start-[-10%] size-[380px] rounded-full bg-[#f2d9b8]/40 blur-3xl" />

      <div className="relative mx-auto grid h-full max-w-lg content-center px-6 pb-14 pt-20 sm:px-10 lg:py-24">
        {/* stack */}
        <div className="relative mx-auto h-[250px] w-[270px] sm:h-[290px] sm:w-[300px] lg:h-[330px] lg:w-[340px]">
          {LOOK.map((l, i) => {
            const k = (i - top + n) % n;
            const isTop = k === 0;
            const tf = isTop && leaving ? "translate(-115%, -6%) rotate(-16deg)" : `translateY(${k * 14}px) scale(${1 - k * 0.055}) rotate(${k === 0 ? -2 : k % 2 ? 3 : -4}deg)`;
            return (
              <div key={i} aria-hidden={!isTop}
                className="absolute inset-x-0 top-0 overflow-hidden rounded-[22px] bg-white shadow-[0_2px_4px_rgb(15_23_42/.04),0_24px_48px_-20px_rgb(15_23_42/.35)]"
                style={{ transform: tf, zIndex: n - k, opacity: isTop && leaving ? 0 : k > 2 ? 0 : 1, transition: "transform .55s cubic-bezier(.2,.8,.2,1), opacity .45s" }}>
                <div className="h-1.5" style={{ background: l.color }} />
                <div className="flex items-center gap-3 px-4 pb-3 pt-3.5">
                  <span className="grid size-10 place-items-center rounded-xl" style={{ background: l.color + "1a", color: l.color }}>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={l.glyph} /></svg>
                  </span>
                  <div className="min-w-0"><b className="block truncate text-sm text-ink">{t.demoBiz[i][0]}</b><span className="text-[11px] font-semibold" style={{ color: l.color }}>{t.ticket} · {t.demoBiz[i][1]}</span></div>
                </div>
                <div className="perf" style={{ ["--notch" as string]: "#f6f7fb" }} />
                <div className="flex items-end justify-between px-4 py-3.5">
                  <div><span className="block text-[11px] text-mute">{t.time}</span><b className="ltr font-[family-name:var(--font-display)] text-[34px] leading-none text-ink">{l.time}</b></div>
                  <div className="text-end"><span className="block text-[11px] text-mute">{t.turnNo}</span><b className="ltr font-[family-name:var(--font-display)] text-xl tracking-widest" style={{ color: l.color }}>{l.no}</b></div>
                </div>
                <div className="barcode mx-4 mb-4 h-7 text-ink/80" />
              </div>
            );
          })}
        </div>

        <div className="mt-10 grid gap-3 text-center lg:mt-14">
          <h2 className="font-[family-name:var(--font-display)] text-[34px] font-bold leading-[1.1] sm:text-[44px]">{t.heroTitle}</h2>
          <p className="mx-auto max-w-sm text-[15px] text-body">{t.heroSub}</p>
          <div className="flex justify-center gap-1.5 pt-1" aria-hidden>
            {LOOK.map((l, i) => <span key={i} className="h-1.5 rounded-full transition-all duration-500" style={{ width: i === top ? 22 : 6, background: i === top ? l.color : "#d7dce6" }} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
