// Normalises Israeli mobile numbers to local format: 05XXXXXXXX
export function normalizePhone(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("972")) d = "0" + d.slice(3);
  if (!d.startsWith("0")) d = "0" + d;
  return /^05\d{8}$/.test(d) ? d : null;
}

export function waLink(phone: string, text = ""): string {
  const intl = "972" + phone.replace(/^0/, "");
  return `https://wa.me/${intl}${text ? "?text=" + encodeURIComponent(text) : ""}`;
}
