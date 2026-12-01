import { redirect } from "next/navigation";
import { Card } from "@/components/ui";
import { OnboardingForm } from "./form";
import { getBusinessOf, requireUser } from "@/lib/auth";
import { getDict } from "@/lib/locale";

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getBusinessOf(user.id)) redirect("/dashboard");
  const { locale, t } = await getDict();
  return (
    <Card className="w-full max-w-[520px] p-6 shadow-pop sm:p-8">
      <div className="mb-6 grid gap-1.5"><h1 className="text-2xl font-bold">{t.obTitle}</h1><p className="text-mute">{t.obSub}</p></div>
      <OnboardingForm locale={locale} />
    </Card>
  );
}
