import type { ReactNode } from "react";
import { SocialIcon, Icon } from "./icons";
import { cx } from "./ui";
import { BizAvatar } from "./dash-nav";
import { instagramUrl, wazeUrl } from "@/lib/social";
import { waLink } from "@/lib/phone";

export type HeroBiz = {
  name: string; city: string; address: string; about: string; phone: string;
  color: string; logo: string | null; cover: string | null; coverColor: string; instagram: string; waze: string;
};

type L = { key: "whatsapp" | "instagram" | "waze" | "phone"; label: string; href: string };

const SOCIAL = { whatsapp: "#12924b", instagram: "#c13584", waze: "#0a9ed1", phone: "#0f172a" } as const;

/**
 * Storefront header of a business's public page: a framed banner with the logo centred on its
 * bottom edge, WhatsApp/Instagram to its right and phone/Waze to its left, then the name below.
 * Also rendered small as the live preview in settings.
 */
export function BusinessHero({ biz, labels, corners, status, preview = false }: {
  biz: HeroBiz; labels: { call: string; map?: string }; corners?: { start?: ReactNode; end?: ReactNode };
  status?: { open: boolean; text: string } | null; preview?: boolean;
}) {
  const link = (key: keyof typeof SOCIAL, label: string, href: string | null) => href ? { key, label, href } : null;
  // RTL: the first group sits to the right of the logo, the second to its left
  const right = [link("whatsapp", "WhatsApp", biz.phone ? waLink(biz.phone) : null), link("instagram", "Instagram", instagramUrl(biz.instagram))].filter(Boolean) as L[];
  const left = [link("phone", labels.call, biz.phone ? `tel:${biz.phone}` : null), link("waze", labels.map ?? "Waze", wazeUrl(biz.waze, biz.address, biz.city))].filter(Boolean) as L[];
  const parts = [biz.address, biz.city].filter(Boolean);
  const place = parts.join(parts.some((x) => /[\u0590-\u05FF]/.test(x)) ? ", " : "، ");
  const btn = preview ? "size-9" : "size-12 sm:size-[52px]";
  const links = (items: L[], side: "start" | "end") => (
    <div className={cx("flex flex-1 gap-2 sm:gap-3", side === "start" ? "justify-end" : "justify-start", preview ? "pb-1" : "pb-1.5 sm:pb-2")}>
      {items.map((l) => (
        <a key={l.key} href={l.href} target={l.key === "phone" ? undefined : "_blank"} rel="noreferrer" aria-label={l.label} title={l.label}
          className={cx("grid place-items-center rounded-full border border-line bg-white shadow-xs transition hover:-translate-y-0.5 hover:shadow-card", btn)}
          style={{ color: SOCIAL[l.key] }}>
          <SocialIcon name={l.key} size={preview ? 16 : 22} />
        </a>
      ))}
    </div>
  );

  const cover = (
    <>
      {biz.cover ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={biz.cover} alt="" className="absolute inset-0 size-full object-cover" />
      ) : (
        <>
          <div aria-hidden className="absolute inset-0 opacity-[.09]" style={{ backgroundImage: "repeating-linear-gradient(135deg, #fff 0 2px, transparent 2px 14px)" }} />
          <span aria-hidden className="absolute -top-[0.28em] start-5 select-none font-[family-name:var(--font-display)] font-extrabold leading-none text-white/[.13]"
            style={{ fontSize: preview ? 130 : "clamp(170px, 30vw, 300px)" }}>{biz.name.trim().charAt(0)}</span>
        </>
      )}
    </>
  );

  return (
    <header className={cx("w-full", preview ? "pointer-events-none select-none px-3 pt-3" : "")}>
      {preview ? (
        <div className="relative h-28 overflow-hidden rounded-[20px]" style={{ background: biz.coverColor }}>
          {cover}
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/25 to-transparent" />
        </div>
      ) : (
        /* full-bleed cover from the very top, melting into the page */
        <div className="relative h-[250px] overflow-hidden sm:h-[340px]" style={{ background: biz.coverColor }}>
          {cover}
          <div aria-hidden className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/30 to-transparent" />
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-[var(--color-paper)] via-[color-mix(in_srgb,var(--color-paper)_55%,transparent)] to-transparent" />
          {(corners?.start || corners?.end) && (
            <div className="absolute inset-x-0 top-0 mx-auto flex max-w-5xl items-center justify-between px-4 pt-4 sm:px-6" style={{ paddingTop: "max(16px, env(safe-area-inset-top))" }}>
              <div>{corners?.start}</div>
              <div>{corners?.end}</div>
            </div>
          )}
        </div>
      )}

      <div className={cx(!preview && "mx-auto max-w-5xl")}>
      {/* identity: logo centred on the banner edge, links on both sides */}
      <div className={cx("relative flex items-end justify-center", preview ? "-mt-9 gap-2 px-1" : "-mt-[74px] gap-3 px-4 sm:-mt-20 sm:gap-6")}>
        {links(right, "start")}
        <div className="shrink-0 rounded-[26px] bg-white p-1.5 shadow-[0_12px_32px_-12px_rgb(15_23_42/.4)]">
          <BizAvatar biz={biz} size={preview ? 60 : 104} />
        </div>
        {links(left, "end")}
      </div>

      <div className={cx("grid justify-items-center text-center", preview ? "gap-1.5 px-3 pt-2.5" : "gap-2.5 px-3 pt-4 sm:px-6")}>
        <h1 className={cx("font-[family-name:var(--font-display)] font-bold leading-[1.1] tracking-normal", preview ? "text-xl" : "text-[30px] sm:text-[42px]")}>{biz.name}</h1>
        {(status || place) && (
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
            {status && (
              <span className={cx("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold",
                status.open ? "border-[#bfe8cf] bg-[#ecfaf1] text-success" : "border-line bg-white text-mute")}>
                <span className={cx("size-1.5 rounded-full", status.open ? "bg-success animate-pulse" : "bg-faint")} />{status.text}
              </span>
            )}
            {place && <p className="inline-flex items-center gap-1.5 text-sm text-mute"><Icon name="pin" size={15} />{place}</p>}
          </div>
        )}
        {biz.about && <p className={cx("max-w-xl text-body", preview ? "text-xs" : "text-[15px] leading-relaxed")}>{biz.about}</p>}
      </div>
      </div>
    </header>
  );
}
