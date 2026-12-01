import type { ReactNode } from "react";
import { cx } from "./ui";
import { BizAvatar } from "./dash-nav";

export type TicketData = {
  biz: { name: string; logo: string | null; color: string };
  label: string;                 // "تذكرة دور"
  services: { name: string; price: number }[];
  rows: { k: string; v: string; big?: boolean; ltr?: boolean }[];
  total?: { k: string; v: string };
  number?: { k: string; v: string };
  empty?: string;
};

/** A paper "turn ticket": header, items, perforation with punched notches, details, stub. */
export function Ticket({ d, printed = false, footer, className = "", notch = "var(--color-paper)" }: { d: TicketData; printed?: boolean; footer?: ReactNode; className?: string; notch?: string }) {
  return (
    <div className={cx("relative overflow-hidden rounded-[26px] border border-line bg-white text-start shadow-[0_2px_4px_rgb(15_23_42/.04),0_30px_60px_-24px_rgb(15_23_42/.28)]", printed && "animate-[print_.7s_cubic-bezier(.2,.8,.2,1)_both]", className)}
      style={{ ["--notch" as string]: notch }}>
      <div className="h-1.5 bg-brand" />
      <div className="flex items-center gap-3 px-5 pb-4 pt-4">
        <BizAvatar biz={d.biz} size={34} />
        <div className="min-w-0 flex-1"><b className="block truncate text-sm text-ink">{d.biz.name}</b><span className="text-[11px] font-semibold uppercase tracking-wide text-brand">{d.label}</span></div>
      </div>

      {d.services.length === 0 && d.empty ? (
        <div className="mx-5 mb-5 grid place-items-center rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-mute">{d.empty}</div>
      ) : (
        <>
          <ul className="grid gap-2 px-5 pb-4">
            {d.services.map((s, i) => (
              <li key={i} className="flex items-baseline justify-between gap-3 text-[15px]"><span className="text-ink">{s.name}</span><span className="tabular-nums text-body">₪{s.price}</span></li>
            ))}
          </ul>
          <div className="perf" />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 px-5 py-4">
            {d.rows.map((r) => (
              <div key={r.k} className={r.big ? "col-span-2" : ""}>
                <dt className="text-[11px] font-medium text-mute">{r.k}</dt>
                <dd className={cx("font-semibold text-ink", r.big ? "font-[family-name:var(--font-display)] text-[28px] leading-tight" : "text-sm", r.ltr && "ltr tabular-nums")}>{r.v}</dd>
              </div>
            ))}
          </dl>
          {(d.total || d.number) && (
            <>
              <div className="perf" />
              <div className="flex items-end justify-between gap-4 px-5 py-4">
                {d.number ? (
                  <div><span className="block text-[11px] font-medium text-mute">{d.number.k}</span><b className="ltr font-[family-name:var(--font-display)] text-3xl tracking-widest text-ink">{d.number.v}</b></div>
                ) : <span />}
                {d.total && <div className="text-end"><span className="block text-[11px] font-medium text-mute">{d.total.k}</span><b className="font-[family-name:var(--font-display)] text-2xl text-ink">{d.total.v}</b></div>}
              </div>
              {printed && <div className="barcode mx-5 mb-5 text-ink" aria-hidden />}
            </>
          )}
        </>
      )}
      {footer && <div className="px-5 pb-5">{footer}</div>}
    </div>
  );
}
