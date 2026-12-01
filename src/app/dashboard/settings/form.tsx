"use client";
import { useActionState, useEffect, useState, type ReactNode } from "react";
import { updateBusiness } from "@/app/actions/business";
import { DICTS, type Locale } from "@/lib/i18n";
import { BRAND_COLORS, COVER_COLORS } from "@/lib/colors";
import { resizeImage } from "@/lib/image";
import { cleanInstagram } from "@/lib/social";
import { bizAbout, bizAddress, bizCity, bizName } from "@/lib/names";
import { Icon } from "@/components/icons";
import { BusinessHero } from "@/components/business-hero";
import { Alert, Button, Card, cx, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { Submit } from "@/components/submit";

type Biz = {
  name: string; nameHe: string; slug: string; phone: string; city: string; cityHe: string; address: string; addressHe: string; about: string; aboutHe: string; color: string; logo: string | null;
  cover: string | null; coverColor: string; instagram: string; waze: string; locale: string; slotStep: number; plan: string;
};

export function SettingsForm({ locale, biz }: { locale: Locale; biz: Biz }) {
  const t = DICTS[locale];
  const [state, action] = useActionState(updateBusiness, undefined);
  const [v, setV] = useState({ ...biz, logo: biz.logo ?? "", cover: biz.cover ?? "" });
  const set = <K extends keyof typeof v>(k: K) => (val: (typeof v)[K]) => setV((o) => ({ ...o, [k]: val }));
  const [imgErr, setImgErr] = useState("");
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (state?.fields?.ok) { setSaved(true); const i = setTimeout(() => setSaved(false), 2500); return () => clearTimeout(i); } }, [state]);

  const upload = (kind: "logo" | "cover") => async (f?: File) => {
    setImgErr("");
    if (!f) return;
    try {
      const data = kind === "logo" ? await resizeImage(f, 320, 320, "image/png") : await resizeImage(f, 1600, 800, "image/jpeg", 0.8);
      set(kind)(data);
    } catch { setImgErr(t.imageError); }
  };

  const preview = (
    <BusinessHero preview labels={{ call: t.call }}
      biz={{ name: bizName(v, locale) || "—", city: bizCity(v, locale), address: bizAddress(v, locale), about: bizAbout(v, locale), phone: v.phone.replace(/\D/g, ""), color: v.color, logo: v.logo || null, cover: v.cover || null, coverColor: v.coverColor, instagram: cleanInstagram(v.instagram), waze: v.waze }} />
  );

  return (
    <form action={action} className="mx-auto max-w-6xl">
      <PageHeader title={t.settingsTitle} sub={t.settingsSub} />
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-6">
          {state?.error && <Alert>{state.error}</Alert>}

          {/* preview on small screens */}
          <div className="xl:hidden"><PreviewFrame label={t.preview}>{preview}</PreviewFrame></div>

          <Section title={t.look}>
            {/* cover */}
            <div className="grid gap-2">
              <span className="text-sm font-medium text-ink">{t.coverImage}</span>
              <div className="flex flex-wrap items-center gap-4">
                <div className="relative h-20 w-36 overflow-hidden rounded-xl border border-line" style={{ background: v.coverColor }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {v.cover && <img src={v.cover} alt="" className="size-full object-cover" />}
                </div>
                <div className="grid gap-2">
                  <div className="flex flex-wrap gap-2">
                    <FileButton onFile={upload("cover")}>{t.uploadCover}</FileButton>
                    {v.cover && <Button type="button" variant="ghost" size="sm" onClick={() => set("cover")("")}>{t.removeCover}</Button>}
                  </div>
                  <span className="text-xs text-mute">{t.coverHint}</span>
                </div>
              </div>
            </div>
            <ColorPicker label={t.coverColor} hint={t.coverColorHint} colors={COVER_COLORS} value={v.coverColor} onChange={set("coverColor")} customLabel={t.customColor} />

            <div className="h-px bg-line" />

            {/* logo */}
            <div className="grid gap-2">
              <span className="text-sm font-medium text-ink">{t.logo}</span>
              <div className="flex flex-wrap items-center gap-4">
                <div className="grid size-20 place-items-center overflow-hidden rounded-2xl border border-line bg-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {v.logo ? <img src={v.logo} alt="" className="size-full object-cover" /> : <span className="text-2xl font-bold text-white size-full grid place-items-center" style={{ background: v.color }}>{v.name.trim().charAt(0)}</span>}
                </div>
                <div className="grid gap-2">
                  <div className="flex flex-wrap gap-2">
                    <FileButton onFile={upload("logo")}>{t.uploadLogo}</FileButton>
                    {v.logo && <Button type="button" variant="ghost" size="sm" onClick={() => set("logo")("")}>{t.removeLogo}</Button>}
                  </div>
                  <span className="text-xs text-mute">PNG · JPG</span>
                </div>
              </div>
            </div>
            {imgErr && <p className="text-sm text-danger">{imgErr}</p>}
            <ColorPicker label={t.buttonsColor} colors={BRAND_COLORS} value={v.color} onChange={set("color")} customLabel={t.customColor} />
            <input type="hidden" name="logo" value={v.logo} />
            <input type="hidden" name="cover" value={v.cover} />
            <input type="hidden" name="coverColor" value={v.coverColor} />
            <input type="hidden" name="color" value={v.color} />
          </Section>

          <Section title={t.socialLinks}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.instagramLabel} htmlFor="instagram">
                <div dir="ltr" className="flex h-11 overflow-hidden rounded-lg border border-line-strong bg-white shadow-xs focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-100">
                  <span className="grid place-items-center border-e border-line bg-soft px-3 text-sm text-mute">@</span>
                  <input id="instagram" name="instagram" value={v.instagram} onChange={(e) => set("instagram")(e.target.value)} placeholder="salon.ahmad"
                    className="min-w-0 flex-1 px-3 text-base text-ink outline-none placeholder:text-faint" autoCapitalize="none" spellCheck={false} />
                </div>
              </Field>
              <Field label={t.phone} htmlFor="phone" hint="WhatsApp">
                <Input id="phone" name="phone" type="tel" dir="ltr" value={v.phone} onChange={(e) => set("phone")(e.target.value)} required />
              </Field>
            </div>
            <Field label={t.wazeLabel} htmlFor="waze" hint={t.wazeHint}>
              <Input id="waze" name="waze" type="url" dir="ltr" value={v.waze} onChange={(e) => set("waze")(e.target.value)} placeholder="https://waze.com/ul/…" />
            </Field>
          </Section>

          <Section title={t.bizInfo}>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.bizNameAr} htmlFor="name"><Input id="name" name="name" lang="ar" value={v.name} onChange={(e) => set("name")(e.target.value)} /></Field>
              <Field label={t.bizNameHe} htmlFor="nameHe"><Input id="nameHe" name="nameHe" lang="he" value={v.nameHe} onChange={(e) => set("nameHe")(e.target.value)} /></Field>
              <Field label={t.cityAr} htmlFor="city"><Input id="city" name="city" lang="ar" value={v.city} onChange={(e) => set("city")(e.target.value)} /></Field>
              <Field label={t.cityHe} htmlFor="cityHe"><Input id="cityHe" name="cityHe" lang="he" value={v.cityHe} onChange={(e) => set("cityHe")(e.target.value)} /></Field>
              <Field label={t.addressAr} htmlFor="address"><Input id="address" name="address" lang="ar" value={v.address} onChange={(e) => set("address")(e.target.value)} /></Field>
              <Field label={t.addressHe} htmlFor="addressHe"><Input id="addressHe" name="addressHe" lang="he" value={v.addressHe} onChange={(e) => set("addressHe")(e.target.value)} /></Field>
              <div className="sm:col-span-2"><Field label={t.slugLabel} htmlFor="slug" hint={t.slugHint}>
                <div dir="ltr" className="flex h-11 overflow-hidden rounded-lg border border-line-strong bg-white shadow-xs focus-within:border-brand focus-within:ring-4 focus-within:ring-brand-100">
                  <span className="grid place-items-center border-e border-line bg-soft px-3 text-sm text-mute">/</span>
                  <input id="slug" name="slug" defaultValue={biz.slug} className="min-w-0 flex-1 px-3 text-base text-ink outline-none" autoCapitalize="none" spellCheck={false} />
                </div>
              </Field></div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.aboutAr} htmlFor="about"><Textarea id="about" name="about" lang="ar" maxLength={300} rows={3} value={v.about} onChange={(e) => set("about")(e.target.value)} /></Field>
              <Field label={t.aboutHe} htmlFor="aboutHe"><Textarea id="aboutHe" name="aboutHe" lang="he" maxLength={300} rows={3} value={v.aboutHe} onChange={(e) => set("aboutHe")(e.target.value)} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t.publicLang} htmlFor="locale">
                <Select id="locale" name="locale" defaultValue={biz.locale}><option value="ar">{t.langName_ar}</option><option value="he">{t.langName_he}</option></Select>
              </Field>
              <Field label={t.slotStep} htmlFor="slotStep">
                <Select id="slotStep" name="slotStep" defaultValue={String(biz.slotStep)}>{[10, 15, 20, 30, 60].map((m) => <option key={m} value={m}>{m} {t.min}</option>)}</Select>
              </Field>
            </div>
          </Section>

          <div className="sticky bottom-0 z-10 -mx-4 flex items-center justify-end gap-3 border-t border-line bg-white/90 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-xl sm:border">
            {saved && <span className="inline-flex items-center gap-1 text-sm font-medium text-success"><Icon name="check" size={16} stroke={2.4} />{t.saved}</span>}
            <Submit>{t.save}</Submit>
          </div>
        </div>

        <aside className="sticky top-8 hidden xl:block"><PreviewFrame label={t.preview}>{preview}</PreviewFrame></aside>
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="grid gap-5 p-5 sm:p-6"><h2 className="text-lg font-semibold">{title}</h2>{children}</Card>;
}

function PreviewFrame({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium text-mute">{label}</span>
      <div className="overflow-hidden rounded-[28px] border border-line bg-[var(--color-paper)] pb-5 shadow-card">{children}</div>
    </div>
  );
}

function FileButton({ onFile, children }: { onFile: (f?: File) => void; children: ReactNode }) {
  return (
    <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line-strong bg-white px-3 text-sm font-semibold text-ink shadow-xs hover:border-faint focus-within:ring-4 focus-within:ring-brand-100">
      {children}
      <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />
    </label>
  );
}

function ColorPicker({ label, hint, colors, value, onChange, customLabel }: { label: string; hint?: string; colors: string[]; value: string; onChange: (c: string) => void; customLabel: string }) {
  const custom = !colors.includes(value);
  return (
    <div className="grid gap-2">
      <span className="text-sm font-medium text-ink">{label}</span>
      <div className="flex flex-wrap items-center gap-2">
        {colors.map((c) => (
          <button key={c} type="button" onClick={() => onChange(c)} aria-label={c} aria-pressed={value === c}
            className="size-9 rounded-full border border-black/10 ring-offset-2 transition aria-pressed:ring-2 aria-pressed:ring-ink" style={{ background: c }} />
        ))}
        <label className={cx("relative grid size-9 cursor-pointer place-items-center rounded-full border border-dashed border-line-strong text-mute ring-offset-2", custom && "ring-2 ring-ink")}
          style={custom ? { background: value, borderStyle: "solid" } : undefined} title={customLabel}>
          {!custom && <Icon name="plus" size={16} />}
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={customLabel} className="absolute inset-0 cursor-pointer opacity-0" />
        </label>
      </div>
      {hint && <span className="text-xs text-mute">{hint}</span>}
    </div>
  );
}
