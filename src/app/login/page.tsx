import { redirect } from "next/navigation";
import Link from "next/link";
import { getMembership, getUser } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { TicketStack } from "@/components/ticket-stack";
import { LangSwitch } from "@/components/lang-switch";
import { Logo } from "@/components/ui";
import { AuthFlow } from "./auth-flow";

export const metadata = { title: "Booki · دخول" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ intent?: string; next?: string }> }) {
  const sp = await searchParams;
  const next = sp.next && /^\/(?![\/\\])\S*$/.test(sp.next) && !sp.next.includes("\\") ? sp.next : "";
  const user = await getUser();
  if (user) redirect(next || ((await getMembership(user)) ? "/dashboard" : sp.intent === "business" ? "/onboarding" : "/me"));
  const { locale, t } = await getDict();
  const intent = sp.intent === "business" ? "business" : "";

  return (
    <div className="min-h-dvh bg-white lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="relative lg:order-2">
        <TicketStack locale={locale} className="lg:sticky lg:top-0 lg:h-dvh" />
        <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 sm:p-6">
          {/* plain <a>: "/" is the static landing page; a client-side <Link> to it shows 404 */}
          <a href="/"><Logo size={28} /></a>
          <LangSwitch locale={locale} />
        </div>
      </div>
      <main className="relative z-10 -mt-6 rounded-t-[28px] bg-white px-6 pb-12 pt-9 shadow-[0_-12px_30px_-20px_rgb(15_23_42/.25)] sm:px-10 lg:order-1 lg:mt-0 lg:flex lg:items-center lg:justify-center lg:rounded-none lg:py-16 lg:shadow-none">
        <div className="mx-auto w-full max-w-[440px]">
          <AuthFlow locale={locale} intent={intent} next={next} start={intent || next ? "phone" : "choose"} />
          <nav className="mt-10 flex justify-center gap-5 text-xs text-faint"><Link href="/terms" className="hover:text-mute">{t.terms}</Link><Link href="/privacy" className="hover:text-mute">{t.privacy}</Link><Link href="/contact" className="hover:text-mute">{t.contactTitle}</Link></nav>
        </div>
      </main>
    </div>
  );
}
