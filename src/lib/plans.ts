import { todayLocal } from "./time";
import { SITE } from "./site";

export const PLANS = {
  basic: { price: 149, staff: 1 },
  pro: { price: 249, staff: 4 },
  business: { price: 399, staff: Infinity },
} as const;
export type PlanKey = keyof typeof PLANS;
export const EXTRA_STAFF_PRICE = 39;
export const TRIAL_DAYS = 14; // free trial length for every new business
export const GRACE_DAYS = 3; // bookings keep working this many days after the paid period ends

export const isPlan = (p: string): p is PlanKey => p in PLANS;

export function staffLimit(b: { plan: string; extraStaff: number }) {
  const base = isPlan(b.plan) ? PLANS[b.plan].staff : 1;
  return b.plan === "pro" ? base + b.extraStaff : base;
}

export function monthlyPrice(b: { plan: string; extraStaff: number }) {
  const base = isPlan(b.plan) ? PLANS[b.plan].price : 0;
  return base + (b.plan === "pro" ? b.extraStaff * EXTRA_STAFF_PRICE : 0);
}

const addDaysStr = (d: string, n: number) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

export type SubState =
  | { kind: "trial"; daysLeft: number }
  | { kind: "paid"; until: string; daysLeft: number }
  | { kind: "grace"; until: string; daysLeft: number }   // expired, still taking bookings for a few days
  | { kind: "expired"; since: string | null };

/** Subscription state of a business, today (Israel time). */
export function subscription(b: { trialEndsAt: Date; paidUntil: string | null }): SubState {
  const today = todayLocal();
  const trialEnd = new Date(b.trialEndsAt).toISOString().slice(0, 10);
  const days = (to: string) => Math.round((Date.parse(to + "T12:00:00Z") - Date.parse(today + "T12:00:00Z")) / 864e5);
  if (b.paidUntil && b.paidUntil >= today) return { kind: "paid", until: b.paidUntil, daysLeft: days(b.paidUntil) };
  if (!b.paidUntil && trialEnd >= today) return { kind: "trial", daysLeft: Math.max(0, days(trialEnd)) };
  const ended = b.paidUntil && b.paidUntil > trialEnd ? b.paidUntil : trialEnd;
  const graceEnd = addDaysStr(ended, GRACE_DAYS);
  if (graceEnd >= today) return { kind: "grace", until: ended, daysLeft: days(graceEnd) };
  return { kind: "expired", since: ended };
}

/**
 * Appointment reminders (with auto-release of unconfirmed visits) and the waiting list:
 * Pro and Business plans only, and every business during its free trial.
 */
export function hasProFeatures(b: { plan: string; trialEndsAt: Date; paidUntil: string | null }) {
  return b.plan !== "basic" || subscription(b).kind === "trial";
}

/** Can customers book this business right now? */
export function acceptsBookings(b: { status: string; trialEndsAt: Date; paidUntil: string | null }) {
  return b.status === "active" && subscription(b).kind !== "expired";
}

export function addMonths(date: string, n: number) {
  const d = new Date(date + "T12:00:00Z");
  const day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.toISOString().slice(0, 10);
}
export { addDaysStr };

/** Where owners reach the platform owner to renew or upgrade (WhatsApp). */
export const SUPPORT_PHONE = SITE.phone;

/** WhatsApp messages included per calendar month (as on the pricing page). */
export const MESSAGE_QUOTA: Record<PlanKey, number> = { basic: 400, pro: 1200, business: 3000 };
export function messageQuota(b: { plan: string }) {
  return isPlan(b.plan) ? MESSAGE_QUOTA[b.plan] : MESSAGE_QUOTA.basic;
}
