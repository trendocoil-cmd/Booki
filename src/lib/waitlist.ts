import "server-only";
import { and, eq, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { availableSlots } from "./slots";
import { sendWhatsApp } from "./whatsapp";
import { appOrigin } from "./origin";
import { DICTS, fmt, isLocale } from "./i18n";
import { formatDate, hhmm, todayLocal } from "./time";
import { inPart, isPart } from "./parts";
import { bizName } from "./names";
import { hasProFeatures } from "./plans";

const RENOTIFY_MIN = 30; // don't message the same person again within this window

/**
 * A slot may have opened on `date` (a booking was cancelled). Tell everyone waiting for that
 * day and part of day, if a time that fits their services is free now. First to book wins:
 * the link opens the booking page with everything pre-filled, and booking re-checks availability.
 */
export async function notifyWaitlist(businessId: string, date: string) {
  if (date < todayLocal()) return 0;
  const [biz, entries] = await Promise.all([
    db.query.businesses.findFirst({ where: eq(s.businesses.id, businessId), columns: { name: true, nameHe: true, slug: true, locale: true, plan: true, trialEndsAt: true, paidUntil: true } }),
    db.query.waitlist.findMany({ where: and(eq(s.waitlist.businessId, businessId), eq(s.waitlist.date, date), eq(s.waitlist.status, "waiting")) }),
  ]);
  if (!biz || !entries.length || !hasProFeatures(biz)) return 0; // the waiting list is a Pro/Business feature
  const origin = await appOrigin();
  let sent = 0;

  for (const w of entries) {
    if (!isPart(w.part)) continue;
    if (w.notifiedAt && Date.now() - w.notifiedAt.getTime() < RENOTIFY_MIN * 60_000) continue;
    const serviceIds = w.serviceIds.split(",").filter(Boolean);
    const slots = await availableSlots({ businessId, serviceIds, date, staffId: w.staffId });
    const fit = slots.find((x) => inPart(x.startMin, w.part as "morning"));
    if (!fit) continue;
    // each person gets the message in the language they used when joining
    const lang = isLocale(w.locale) ? w.locale : isLocale(biz.locale) ? biz.locale : "ar";
    const t = DICTS[lang];
    const q = new URLSearchParams({ d: date, t: String(fit.startMin), s: serviceIds.join(","), ...(w.staffId ? { st: w.staffId } : {}) });
    const body = fmt(t.wlMessage, {
      name: w.name.split(" ")[0], biz: bizName(biz, lang), date: formatDate(date, lang), time: hhmm(fit.startMin),
      link: `${origin}/${biz.slug}?${q}`, remove: `${origin}/w/${w.token}`,
    });
    await sendWhatsApp({ businessId, phone: w.phone, kind: "waitlist", body, template: {
      name: "booki_waitlist", lang, body: [w.name.split(" ")[0], bizName(biz, lang), formatDate(date, lang), hhmm(fit.startMin)],
      buttons: [{ type: "url", suffix: `${biz.slug}?${q}` }, { type: "url", suffix: `w/${w.token}` }],
    } });
    await db.update(s.waitlist).set({ notifiedAt: new Date() }).where(eq(s.waitlist.id, w.id));
    sent++;
  }
  return sent;
}

/** After someone books, close their waitlist entries for that day. */
export async function closeWaitlistFor(businessId: string, phone: string, date: string) {
  const rows = await db.query.waitlist.findMany({ where: and(eq(s.waitlist.businessId, businessId), eq(s.waitlist.phone, phone), eq(s.waitlist.date, date), eq(s.waitlist.status, "waiting")), columns: { id: true } });
  if (rows.length) await db.update(s.waitlist).set({ status: "booked" }).where(inArray(s.waitlist.id, rows.map((r) => r.id)));
}
