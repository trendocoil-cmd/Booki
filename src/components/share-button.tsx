"use client";
import { useState } from "react";
import { Icon } from "./icons";

/** Shares the page link (native share sheet on phones, copy-to-clipboard elsewhere). */
export function ShareButton({ title, label, copied }: { title: string; label: string; copied: string }) {
  const [done, setDone] = useState(false);
  const share = async () => {
    const url = window.location.origin + window.location.pathname;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      setDone(true); setTimeout(() => setDone(false), 1800);
    } catch { /* user closed the sheet */ }
  };
  return (
    <div className="relative">
      <button type="button" onClick={share} aria-label={label} title={label}
        className="grid size-[38px] place-items-center rounded-[10px] bg-white/90 text-ink shadow-[0_6px_20px_-8px_rgb(15_23_42/.45)] backdrop-blur transition hover:bg-white active:scale-95">
        <Icon name="share" size={19} stroke={1.9} />
      </button>
      {done && <span role="status" className="absolute end-0 top-full mt-2 whitespace-nowrap rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-white shadow-card">{copied}</span>}
    </div>
  );
}
