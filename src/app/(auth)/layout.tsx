import Link from "next/link";
import { Logo } from "@/components/ui";
import { LangSwitch } from "@/components/lang-switch";
import { getLocale } from "@/lib/locale";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <div className="relative min-h-dvh bg-gradient-to-b from-[#f4f6ff] to-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(67_97_238/.10)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(#000,transparent_55%)]" />
      <header className="relative mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        {/* plain <a>: "/" is the static landing page; a client-side <Link> to it shows 404 */}
        <a href="/"><Logo /></a>
        <LangSwitch locale={locale} />
      </header>
      <main className="relative grid place-items-center px-4 pb-16 pt-6 sm:pt-12">{children}</main>
    </div>
  );
}
