import { getLocale } from "@/lib/locale";
import { LEGAL } from "@/lib/legal";
import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "شروط الاستخدام · Booki" };
export default async function Terms() {
  const locale = await getLocale();
  return <LegalPage locale={locale} doc={LEGAL.terms[locale]} />;
}
