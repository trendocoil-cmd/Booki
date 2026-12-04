/**
 * Company details shown on the legal and contact pages.
 * Fill these in (or set the environment variables) before going live.
 */
export const SITE = {
  brand: "Booki",
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME || "MADAR",
  companyId: process.env.NEXT_PUBLIC_COMPANY_ID || "", // optional: left out of the pages when empty
  address: process.env.NEXT_PUBLIC_ADDRESS || "", // optional: left out of the pages when empty
  email: process.env.NEXT_PUBLIC_EMAIL || "‹الإيميل›",
  phone: process.env.NEXT_PUBLIC_SUPPORT_PHONE || "0547267713",
  courtCity: process.env.NEXT_PUBLIC_COURT_CITY || "‹المدينة›",
  updated: "2026-11-30",
};
