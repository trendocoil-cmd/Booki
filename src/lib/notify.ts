import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, gte, inArray, isNull, lte, ne } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { sendWhatsApp, type Template } from "./whatsapp";
import { notifyWaitlist } from "./waitlist";
import { appOrigin } from "./origin";
import { DICTS, fmt, isLocale, type Locale } from "./i18n";
import { addDays, formatDate, hhmm, nowMinutesLocal, todayLocal } from "./time";
import { bizName, svcName } from "./names";
import { acceptsBookings, hasProFeatures } from "./plans";

/** Customers may cancel through their link until this long before the appointment. */
export const CANCEL_CUTOFF_MIN = 120;
export const TOKEN_RE = /^[a-f0-9]{48}$/;
export const newToken = () => randomBytes(24).toString("hex");

/** Minutes from now until `date` at `startMin` (Israel time). Negative = already started. */
export function minutesUntil(date: string, startMin: number) {
  const today = todayLocal();
  const days = Math.round((Date.parse(date + "T00:00:00Z") - Date.parse(today + "T00:00:00Z")) / 864e5);
  return days * 1440 + startMin - nowMinutesLocal();
}

type Row = typeof s.appointments.$inferSelect;
type Visit = {
  rows: Row[]; first: Row; last: Row;
  business: typeof s.businesses.$inferSelect;
  client: typeof s.clients.$inferSelect;
  staff: { name: string };
  services: { name: string; nameHe: string }[];
};

/** All appointments booked together with this one (same group), in time order. */
async function loadVisit(where: ReturnType<typeof eq>): Promise<Visit | null> {
  const one = await db.query.appointments.findFirst({ where });
  if (!one) return null;
  const rows = one.groupId
    ? await db.query.appointments.findMany({ where: and(eq(s.appointments.groupId, one.groupId), eq(s.appointments.businessId, one.businessId)), orderBy: (a, { asc }) => [asc(a.startMin)] })
    : [one];
  const [business, client, staff, services] = await Promise.all([
    db.query.businesses.findFirst({ where: eq(s.businesses.id, one.businessId) }),
    db.query.clients.findFirst({ where: eq(s.clients.id, one.clientId) }),
    db.query.staff.findFirst({ where: eq(s.staff.id, one.staffId), columns: { name: true } }),
    db.query.services.findMany({ where: inArray(s.services.id, rows.map((r) => r.serviceId)), columns: { id: true, name: true, nameHe: true } }),
  ]);
  if (!business || !client) return null;
  const ordered = rows.map((r) => services.find((x) => x.id === r.serviceId)).filter(Boolean) as { name: string; nameHe: string }[];
  return { rows, first: rows[0], last: rows[rows.length - 1], business, client, staff: staff ?? { name: "" }, services: ordered };
}
export const visitByToken = (token: string) => (TOKEN_RE.test(token) ? loadVisit(eq(s.appointments.confirmToken, token)) : Promise.resolve(null));
const visitById = (id: string) => loadVisit(eq(s.appointments.id, id));

const langOf = (v: Visit): Locale => (isLocale(v.client.locale) ? v.client.locale : isLocale(v.business.locale) ? v.business.locale : "ar");
const live = (v: Visit) => v.rows.filter((r) => r.status !== "cancelled");

/** Every visit gets one private token, shared by its rows. */
async function ensureToken(v: Visit) {
  const existing = v.rows.find((r) => r.confirmToken)?.confirmToken;
  if (existing && v.rows.every((r) => r.confirmToken === existing)) return existing;
  const token = existing ?? newToken();
  await db.update(s.appointments).set({ confirmToken: token }).where(inArray(s.appointments.id, v.rows.map((r) => r.id)));
  return token;
}

function texts(v: Visit) {
  const lang = langOf(v);
  const vars = {
    name: v.client.name.split(" ")[0] || v.client.name,
    biz: bizName(v.business, lang),
    date: formatDate(v.first.date, lang),
    time: hhmm(v.first.startMin),
    services: v.services.map((x) => svcName(x, lang)).join(" + "),
  };
  return { lang, t: DICTS[lang], ...vars, vars };
}

/** Right after booking: details + private link. */
export async function sendBookingConfirmation(appointmentId: string) {
  const v = await visitById(appointmentId);
  if (!v || !v.business.notifyOnBook || !live(v).length) return false;
  const token = await ensureToken(v);
  const x = texts(v); const origin = await appOrigin();
  const tpl: Template = { name: "booki_booking", lang: x.lang, body: [x.name, x.biz, x.date, x.time, x.services], buttons: [{ type: "url", suffix: token }] };
  return sendWhatsApp({ businessId: v.business.id, phone: v.client.phone, kind: "booking", template: tpl,
    body: fmt(x.t.waBooked, { ...x.vars, link: `${origin}/c/${token}` }) });
}

/** The customer confirmed (button in WhatsApp or on the /c page). */
export async function confirmVisit(token: string): Promise<"ok" | "cancelled" | "missing"> {
  const v = await visitByToken(token);
  if (!v) return "missing";
  if (!live(v).length) return "cancelled";
  await db.update(s.appointments).set({ confirmedAt: new Date() })
    .where(and(eq(s.appointments.confirmToken, token), ne(s.appointments.status, "cancelled"), isNull(s.appointments.confirmedAt)));
  return "ok";
}

/** The customer cancelled through their link (not too close to the time). */
export async function cancelVisit(token: string): Promise<"ok" | "late" | "missing"> {
  const v = await visitByToken(token);
  if (!v || !live(v).length) return "missing";
  if (minutesUntil(v.first.date, v.first.startMin) < CANCEL_CUTOFF_MIN) return "late";
  await db.update(s.appointments).set({ status: "cancelled" }).where(and(eq(s.appointments.confirmToken, token), ne(s.appointments.status, "cancelled")));
  await notifyWaitlist(v.business.id, v.first.date);
  return "ok";
}

/**
 * The scheduled job (every ~10 minutes):
 *  1. reminders `remindHours` before each visit, with a "confirm" button and the private link;
 *  2. if the business wants it, visits still unconfirmed `releaseHours` before are released
 *     and the waiting list hears about the free time.
 */
export async function runScheduled() {
  const today = todayLocal();
  const rows = await db.query.appointments.findMany({
    where: and(gte(s.appointments.date, today), lte(s.appointments.date, addDays(today, 3)), ne(s.appointments.status, "cancelled"), ne(s.appointments.status, "completed"), ne(s.appointments.status, "no_show")),
    columns: { id: true, groupId: true, date: true, startMin: true, businessId: true, reminderSentAt: true, confirmedAt: true, createdAt: true },
  });
  // one visit = the earliest row of its group
  const firsts = new Map<string, (typeof rows)[number]>();
  for (const r of rows) {
    const k = r.groupId ?? r.id, cur = firsts.get(k);
    if (!cur || r.date < cur.date || (r.date === cur.date && r.startMin < cur.startMin)) firsts.set(k, r);
  }
  const bizIds = [...new Set([...firsts.values()].map((r) => r.businessId))];
  const businesses = new Map((bizIds.length ? await db.query.businesses.findMany({ where: inArray(s.businesses.id, bizIds) }) : []).map((b) => [b.id, b]));
  const origin = await appOrigin();
  let reminded = 0, released = 0;

  for (const r of firsts.values()) {
    const b = businesses.get(r.businessId);
    // reminders and auto-release are Pro/Business features (and on during the free trial)
    if (!b || !acceptsBookings(b) || !hasProFeatures(b)) continue;
    const left = minutesUntil(r.date, r.startMin);
    if (left <= 0) continue;

    // 1. reminder — skipped for visits booked inside the reminder window (they just got the booking message)
    const bookedBefore = left + (Date.now() - r.createdAt.getTime()) / 60_000;
    if (b.remindHours > 0 && !r.reminderSentAt && left <= b.remindHours * 60 && bookedBefore > b.remindHours * 60) {
      const v = await visitById(r.id);
      if (!v) continue;
      const token = await ensureToken(v);
      const x = texts(v);
      const tpl: Template = { name: "booki_reminder", lang: x.lang, body: [x.name, x.biz, x.date, x.time], buttons: [{ type: "reply", payload: `CONFIRM:${token}` }, { type: "url", suffix: token }] };
      await sendWhatsApp({ businessId: b.id, phone: v.client.phone, kind: "reminder", template: tpl, body: fmt(x.t.waReminder, { ...x.vars, link: `${origin}/c/${token}` }) });
      // marked even if the quota stopped it, so we don't retry every 10 minutes
      await db.update(s.appointments).set({ reminderSentAt: new Date() }).where(inArray(s.appointments.id, v.rows.map((x) => x.id)));
      reminded++;
      continue;
    }

    // 2. release — only after a real reminder went out at least 30 minutes ago
    if (b.autoRelease && r.reminderSentAt && !r.confirmedAt && left <= b.releaseHours * 60 && Date.now() - r.reminderSentAt.getTime() > 30 * 60_000) {
      const v = await visitById(r.id);
      if (!v || v.rows.some((x) => x.confirmedAt)) continue;
      await db.update(s.appointments).set({ status: "cancelled" }).where(and(inArray(s.appointments.id, v.rows.map((x) => x.id)), ne(s.appointments.status, "cancelled")));
      const x = texts(v);
      const tpl: Template = { name: "booki_released", lang: x.lang, body: [x.name, x.biz, x.date, x.time], buttons: [{ type: "url", suffix: b.slug }] };
      await sendWhatsApp({ businessId: b.id, phone: v.client.phone, kind: "released", template: tpl, body: fmt(x.t.waReleased, { ...x.vars, link: `${origin}/${b.slug}` }) });
      await notifyWaitlist(b.id, r.date);
      released++;
    }
  }
  return { reminded, released };
}

/** Free-text answer after a button press (allowed: the customer just wrote to us). */
export async function replyAfterConfirm(token: string) {
  const v = await visitByToken(token);
  if (!v) return;
  const x = texts(v);
  await sendWhatsApp({ businessId: v.business.id, phone: v.client.phone, kind: "reply", reply: true,
    body: live(v).length ? fmt(x.t.waConfirmedReply, x.vars) : fmt(x.t.waAlreadyCancelled, { link: `${await appOrigin()}/${v.business.slug}` }) });
}
