/**
 * Bookable start times for one staff member on one day.
 *
 * Times are offered every `step` minutes (the business setting), but each free stretch
 * starts exactly when the working day starts or when the previous appointment ends.
 * Example (step 15, 30-minute service, day starts 09:00):
 *   nothing booked          → 09:00, 09:15, 09:30 …
 *   09:00–09:30 is booked   → 09:30, 09:45, 10:00 …
 *   09:00–09:20 is booked   → 09:20, 09:35, 09:50 …
 */
export function packedStarts(dayStart: number, dayEnd: number, busy: { startMin: number; endMin: number }[], dur: number, step: number): number[] {
  const blocks = busy.filter((b) => b.endMin > dayStart && b.startMin < dayEnd).sort((a, b) => a.startMin - b.startMin);
  const out: number[] = [];
  let cursor = dayStart;
  for (const b of [...blocks, { startMin: dayEnd, endMin: dayEnd }]) {
    for (let t = cursor; t + dur <= b.startMin; t += step) out.push(t);
    cursor = Math.max(cursor, b.endMin);
  }
  return out;
}
