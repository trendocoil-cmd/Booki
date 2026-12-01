import { addDays, weekdayOf } from "./time";

type Hours = { weekday: number; startMin: number; endMin: number };

/** Whether the business is open right now, and when it closes or next opens (from staff hours). */
export function openState(hours: Hours[], today: string, nowMin: number):
  { open: true; closes: number } | { open: false; next: { date: string; start: number } | null } {
  const span = (d: string) => {
    const h = hours.filter((x) => x.weekday === weekdayOf(d));
    return h.length ? { start: Math.min(...h.map((x) => x.startMin)), end: Math.max(...h.map((x) => x.endMin)) } : null;
  };
  const t = span(today);
  if (t && nowMin >= t.start && nowMin < t.end) return { open: true, closes: t.end };
  if (t && nowMin < t.start) return { open: false, next: { date: today, start: t.start } };
  for (let i = 1; i <= 7; i++) {
    const d = addDays(today, i), s = span(d);
    if (s) return { open: false, next: { date: d, start: s.start } };
  }
  return { open: false, next: null };
}
