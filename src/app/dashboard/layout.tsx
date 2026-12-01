import { headers } from "next/headers";
import { DashNav } from "@/components/dash-nav";
import { requireMember } from "@/lib/auth";
import { db, schema as s } from "@/db";
import { eq } from "drizzle-orm";
import { getDict } from "@/lib/locale";
import { fmt } from "@/lib/i18n";
import { SUPPORT_PHONE, subscription } from "@/lib/plans";
import { waLink } from "@/lib/phone";
import { formatDate } from "@/lib/time";
import { bizCity, bizName } from "@/lib/names";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { business, role, staffId } = await requireMember();
  const me = staffId ? await db.query.staff.findFirst({ where: eq(s.staff.id, staffId), columns: { name: true } }) : null;
  const { locale, t } = await getDict();
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const sub = subscription(business);
  const subText = sub.kind === "trial" ? fmt(t.subTrial, { n: sub.daysLeft }) : sub.kind === "paid" ? fmt(t.subPaid, { d: formatDate(sub.until, locale, { day: "numeric", month: "short", year: "numeric" }) })
    : sub.kind === "grace" ? fmt(t.subGrace, { n: sub.daysLeft }) : t.subExpired;
  const planName = String(t[("plan_" + business.plan) as keyof typeof t] ?? business.plan);
  const plan = { name: planName, text: subText, tone: sub.kind === "paid" ? "ok" : sub.kind === "trial" ? "info" : "warn", renewUrl: waLink(SUPPORT_PHONE, fmt(t.renewMsg, { biz: bizName(business, locale), slug: business.slug })) } as const;
  return (
    <div className="min-h-dvh bg-white lg:flex">
      <DashNav locale={locale} origin={origin} plan={role === "owner" ? plan : null} staffName={me?.name}
        biz={{ name: bizName(business, locale), slug: business.slug, logo: business.logo, color: business.color, city: bizCity(business, locale) }} />
      <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}
