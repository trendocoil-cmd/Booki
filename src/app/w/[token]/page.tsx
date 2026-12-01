import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getDict } from "@/lib/locale";
import { fmt } from "@/lib/i18n";
import { formatDate } from "@/lib/time";
import { Logo } from "@/components/ui";
import { RemoveButton } from "./remove";
import { bizName } from "@/lib/names";

export const metadata = { title: "Booki", robots: { index: false } };

/** Leave-the-waitlist page. Removal needs a click (POST): WhatsApp link previews must not remove anyone. */
export default async function WaitlistPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { locale, t } = await getDict();
  const w = /^[a-f0-9]{32}$/.test(token) ? await db.query.waitlist.findFirst({ where: eq(s.waitlist.token, token), with: { business: true } }) : null;
  const parts: Record<string, string> = { morning: t.morning, noon: t.noon, evening: t.evening };
  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--color-surface)] px-4">
      <div className="grid w-full max-w-sm justify-items-center gap-5 rounded-3xl border border-line bg-white p-7 text-center shadow-card">
        <Logo />
        {!w || w.status !== "waiting" ? (
          <p className="text-mute">{w ? t.wlRemovedSub : t.wlNotFound}</p>
        ) : (
          <>
            <div className="grid gap-1.5">
              <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold">{t.wlRemoveQ}</h1>
              <p className="text-sm text-mute">{fmt(t.wlFor, { biz: bizName(w.business, locale), date: formatDate(w.date, locale), part: parts[w.part] ?? w.part })}</p>
            </div>
            <RemoveButton token={token} label={t.wlRemoveBtn} done={t.wlRemovedTitle} />
          </>
        )}
      </div>
    </div>
  );
}
