/**
 * Company details shown on the legal and contact pages.
 * Fill these in (or set the environment variables) before going live.
 */
export const SITE = {
  brand: "Booki",
  legalName: process.env.NEXT_PUBLIC_LEGAL_NAME || "‹اسم صاحب النظام / الشركة›",
  companyId: process.env.NEXT_PUBLIC_COMPANY_ID || "‹رقم עוסק / ח.פ›",
  address: process.env.NEXT_PUBLIC_ADDRESS || "‹العنوان›",
  email: process.env.NEXT_PUBLIC_EMAIL || "‹الإيميل›",
  phone: process.env.NEXT_PUBLIC_SUPPORT_PHONE || "0500000000",
  courtCity: process.env.NEXT_PUBLIC_COURT_CITY || "‹المدينة›",
  updated: "2026-11-30",
};
