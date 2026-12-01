export const TINTS = ["sky", "mint", "peach", "lilac", "rose", "sand"] as const;
export type Tint = (typeof TINTS)[number];
export const TINT_DOT: Record<Tint, string> = {
  sky: "#1d6fc4", mint: "#15803d", peach: "#c2410c", lilac: "#6d28d9", rose: "#e11d48", sand: "#b7791f",
};
export const BRAND_COLORS = ["#4361ee", "#0f766e", "#16a34a", "#db2777", "#9333ea", "#ea580c", "#0f172a", "#b45309"];

/** Suggested header backgrounds (owners can also pick any colour). */
export const COVER_COLORS = ["#1f2a44", "#0f3d3e", "#2d1b3d", "#3b2a20", "#111111", "#7a1f2b", "#e8f0fb", "#eaf6ef", "#fdeff2", "#f4ece1"];

export const isHex = (c: string) => /^#[0-9a-f]{6}$/i.test(c);

/** True when white text reads better than dark text on this colour. */
export function isDark(hex: string): boolean {
  if (!isHex(hex)) return true;
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.4;
}
