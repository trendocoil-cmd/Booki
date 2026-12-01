import type { Locale } from "./i18n";

/** Service name in the viewer's language, falling back to the other language. */
export function svcName(s: { name: string; nameHe: string }, locale: Locale | string) {
  return locale === "he" ? s.nameHe || s.name : s.name || s.nameHe;
}

/** Business name in the viewer's language, falling back to the other language. */
export function bizName(b: { name: string; nameHe: string }, locale: Locale | string) {
  return locale === "he" ? b.nameHe || b.name : b.name || b.nameHe;
}

/** Business description in the viewer's language (falls back to the other one). */
export function bizAbout(b: { about: string; aboutHe: string }, locale: string) {
  return locale === "he" ? b.aboutHe || b.about : b.about || b.aboutHe;
}

/** City / street address in the viewer's language (falls back to the other one). */
export function bizCity(b: { city: string; cityHe: string }, locale: string) {
  return locale === "he" ? b.cityHe || b.city : b.city || b.cityHe;
}
export function bizAddress(b: { address: string; addressHe: string }, locale: string) {
  return locale === "he" ? b.addressHe || b.address : b.address || b.addressHe;
}
