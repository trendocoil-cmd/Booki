import { getLocale } from "@/lib/locale";
import { LEGAL } from "@/lib/legal";
import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "سياسة الخصوصية · Booki" };
export default async function Privacy() {
  const locale = await getLocale();
  return <LegalPage locale={locale} doc={LEGAL.privacy[locale]} />;
}
