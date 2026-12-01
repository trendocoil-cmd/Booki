/** Accepts "@name", "name" or an instagram.com URL and returns the bare username. */
export function cleanInstagram(input: string): string {
  let v = input.trim();
  const m = /instagram\.com\/([A-Za-z0-9._]+)/i.exec(v);
  if (m) v = m[1];
  v = v.replace(/^@/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(v) ? v : "";
}

/** Keeps only real Waze links. */
export function cleanWaze(input: string): string {
  const v = input.trim();
  try {
    const u = new URL(v);
    return u.protocol === "https:" && /(^|\.)waze\.com$/i.test(u.hostname) ? u.toString() : "";
  } catch { return ""; }
}

export function instagramUrl(user: string) {
  return user ? `https://instagram.com/${user}` : null;
}

export function wazeUrl(waze: string, address: string, city: string) {
  if (waze) return waze;
  const q = [address, city].filter(Boolean).join(" ").trim();
  return q ? `https://waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes` : null;
}
