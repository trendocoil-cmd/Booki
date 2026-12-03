import { getDict } from "@/lib/locale";
import { btnClass, Logo } from "@/components/ui";

export default async function NotFound() {
  const { locale } = await getDict();
  return (
    <div className="grid min-h-dvh place-items-center bg-soft px-4 text-center">
      <div className="grid justify-items-center gap-4">
        <Logo />
        <p className="text-6xl font-bold text-ink">404</p>
        <p className="text-mute">{locale === "he" ? "העמוד לא נמצא." : "الصفحة مش موجودة."}</p>
        {/* plain <a>: "/" is the static landing page; a client-side <Link> to it shows 404 */}
        <a href="/" className={btnClass("secondary")}>{locale === "he" ? "לדף הבית" : "للصفحة الرئيسية"}</a>
      </div>
    </div>
  );
}
