"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icons";

/** Accessible modal built on the native <dialog> element. */
export function Dialog({ open, onClose, title, children, closeLabel = "Close" }: { open: boolean; onClose: () => void; title: ReactNode; children: ReactNode; closeLabel?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className="m-auto w-[min(100vw-24px,480px)] rounded-2xl border border-line bg-white p-0 text-body shadow-pop backdrop:bg-ink/30 backdrop:backdrop-blur-[2px]">
      {open && (
        <div className="grid max-h-[85dvh] grid-rows-[auto_1fr]">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className="text-lg font-semibold">{title}</h2>
            <button onClick={onClose} aria-label={closeLabel} className="grid size-9 place-items-center rounded-lg text-mute hover:bg-soft hover:text-ink"><Icon name="x" size={18} /></button>
          </div>
          <div className="overflow-y-auto p-5">{children}</div>
        </div>
      )}
    </dialog>
  );
}
