import type { ComponentProps, ReactNode } from "react";

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

const BTN = {
  primary: "bg-brand text-white hover:bg-brand-hover shadow-[0_1px_2px_rgb(67_97_238/.3),inset_0_1px_0_rgb(255_255_255/.15)]",
  secondary: "bg-white text-ink border border-line-strong hover:border-faint shadow-xs",
  ghost: "text-body hover:bg-soft hover:text-ink",
  danger: "bg-white text-danger border border-red-200 hover:bg-red-50",
} as const;
const SIZE = { sm: "h-9 px-3 text-sm", md: "h-11 px-4 text-[15px]", lg: "h-12 px-5 text-base" } as const;

export function btnClass(variant: keyof typeof BTN = "primary", size: keyof typeof SIZE = "md", extra = "") {
  return cx(
    "inline-flex items-center gap-2 rounded-lg font-semibold whitespace-nowrap transition-colors disabled:opacity-60 disabled:pointer-events-none",
    extra.includes("justify-") ? "" : "justify-center",
    BTN[variant], SIZE[size], extra,
  );
}

export function Button({ variant = "primary", size = "md", className = "", ...p }: ComponentProps<"button"> & { variant?: keyof typeof BTN; size?: keyof typeof SIZE }) {
  return <button {...p} className={btnClass(variant, size, className)} />;
}

export const inputClass =
  "w-full h-11 rounded-lg border border-line-strong bg-white px-3 text-base text-ink placeholder:text-faint shadow-xs transition focus:border-brand focus:ring-4 focus:ring-brand-100 focus:outline-none aria-[invalid=true]:border-danger";

export function Input(p: ComponentProps<"input">) {
  return <input {...p} className={cx(inputClass, p.className)} />;
}
export function Select(p: ComponentProps<"select">) {
  return <select {...p} className={cx(inputClass, "pe-8", p.className)} />;
}
export function Textarea(p: ComponentProps<"textarea">) {
  return <textarea {...p} className={cx(inputClass, "h-auto min-h-24 py-2.5", p.className)} />;
}

export function Field({ label, hint, error, children, htmlFor }: { label: ReactNode; hint?: ReactNode; error?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">{label}</label>
      {children}
      {error ? <p className="text-sm text-danger">{error}</p> : hint ? <p className="text-sm text-mute">{hint}</p> : null}
    </div>
  );
}

export function Card({ className = "", ...p }: ComponentProps<"div">) {
  return <div {...p} className={cx("rounded-2xl border border-line bg-white shadow-xs", className)} />;
}

export function PageHeader({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="grid gap-1">
        <h1 className="text-2xl font-bold sm:text-[28px]">{title}</h1>
        {sub && <p className="text-mute">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid justify-items-center gap-4 rounded-2xl border border-dashed border-line-strong bg-soft px-6 py-14 text-center text-mute">
      <p className="max-w-sm">{children}</p>
      {action}
    </div>
  );
}

/** The booki wordmark: the "oo" are eyes and there's a smile under them. `size` = height in px. */
export function Logo({ size = 30, tone = "brand" }: { size?: number; tone?: "brand" | "white" | "ink" }) {
  const c = tone === "white" ? "#fff" : tone === "ink" ? "#0f172a" : "#4361ee";
  const pupil = tone === "white" ? "#4361ee" : "#fff";
  return (
    <svg role="img" aria-label="booki" width={(size * 290) / 124} height={size} viewBox="0 0 290 124" fill="none" className="block shrink-0">
      <g stroke={c} strokeWidth="13" strokeLinecap="round">
        <path d="M14 10v52" /><circle cx="35" cy="62" r="21" />
        <path d="M214 10v72M219 63l25-23M227 57l20 25" /><path d="M270 46v36" />
        <path d="M116 102q19 16 38 0" strokeWidth="10" />
      </g>
      <circle cx="104" cy="56" r="28" fill={c} /><circle cx="166" cy="56" r="28" fill={c} />
      <circle cx="112" cy="47" r="8.5" fill={pupil} /><circle cx="174" cy="47" r="8.5" fill={pupil} />
      <circle cx="270" cy="20" r="8" fill={c} />
    </svg>
  );
}

export function Alert({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "info" }) {
  return (
    <div role="alert" className={cx("rounded-lg border px-3.5 py-2.5 text-sm", tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-brand-100 bg-brand-50 text-brand")}>
      {children}
    </div>
  );
}
