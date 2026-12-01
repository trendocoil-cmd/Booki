import { requireMember } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { SecurityCard } from "../settings/security";

export default async function PasswordPage() {
  const { user } = await requireMember();
  const { locale, t } = await getDict();
  return (
    <div className="mx-auto grid max-w-3xl gap-6">
      <h1 className="font-[family-name:var(--font-display)] text-[28px] font-bold">{t.changePw}</h1>
      <SecurityCard wide locale={locale} hasPassword={!!user.passwordHash} phone={user.phone} />
    </div>
  );
}
