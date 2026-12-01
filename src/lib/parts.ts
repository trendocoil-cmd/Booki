/** Parts of the day used by the booking page and the waitlist (minutes from midnight). */
export const PARTS = { morning: [0, 720], noon: [720, 1020], evening: [1020, 1440] } as const;
export type Part = keyof typeof PARTS;
export const isPart = (p: string): p is Part => p in PARTS;
export const inPart = (min: number, p: Part) => min >= PARTS[p][0] && min < PARTS[p][1];
