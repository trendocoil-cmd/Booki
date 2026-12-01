import { hhmm } from "./time";

/** "Add to Google Calendar" link for a local (Israel) date and time range. */
export function googleCalendarUrl(o: { title: string; date: string; startMin: number; endMin: number; location?: string; details?: string }) {
  const stamp = (m: number) => o.date.replace(/-/g, "") + "T" + hhmm(m).replace(":", "") + "00";
  const q = new URLSearchParams({ action: "TEMPLATE", text: o.title, dates: `${stamp(o.startMin)}/${stamp(o.endMin)}`, ctz: "Asia/Jerusalem" });
  if (o.location) q.set("location", o.location);
  if (o.details) q.set("details", o.details);
  return `https://calendar.google.com/calendar/render?${q}`;
}
