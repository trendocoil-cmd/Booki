import "server-only";
import { db, schema as s } from "@/db";
import { isLocale } from "./i18n";

/** Creates or updates a client by phone. `locale` (when given) becomes the language of their messages. */
export async function upsertClient(businessId: string, name: string, phone: string, locale?: string) {
  const lang = locale && isLocale(locale) ? locale : undefined;
  const [c] = await db.insert(s.clients).values({ businessId, name, phone, ...(lang ? { locale: lang } : {}) })
    .onConflictDoUpdate({ target: [s.clients.businessId, s.clients.phone], set: { name, ...(lang ? { locale: lang } : {}) } })
    .returning();
  return c;
}
