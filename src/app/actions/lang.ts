"use server";
import { cookies } from "next/headers";
import { isLocale } from "@/lib/i18n";
import { LANG_COOKIE } from "@/lib/locale";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getUser } from "@/lib/auth";

export async function setLanguage(locale: string) {
  if (!isLocale(locale)) return;
  (await cookies()).set(LANG_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  // signed-in people get their messages in the language they chose
  const user = await getUser();
  if (user && user.locale !== locale) await db.update(s.users).set({ locale }).where(eq(s.users.id, user.id));
}
