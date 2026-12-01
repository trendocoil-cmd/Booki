import "server-only";
import { cookies } from "next/headers";
import { DICTS, isLocale, type Locale } from "./i18n";

export const LANG_COOKIE = "booki_lang";

export async function getLocale(): Promise<Locale> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLocale(v) ? v : "ar";
}

export async function getDict() {
  const locale = await getLocale();
  return { locale, t: DICTS[locale] };
}

/** The visitor's explicit language choice, if they made one. */
export async function getLocaleChoice(): Promise<Locale | undefined> {
  const v = (await cookies()).get(LANG_COOKIE)?.value;
  return isLocale(v) ? v : undefined;
}
