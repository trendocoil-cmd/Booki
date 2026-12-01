import { and, desc, eq, ilike, ne, or, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireBusiness } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { formatDate } from "@/lib/time";
import { waLink } from "@/lib/phone";
import { Card, Empty, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons";

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { business } = await requireBusiness();
  const { locale, t } = await getDict();
  const q = ((await searchParams).q ?? "").trim().slice(0, 60);
  const digits = q.replace(/\D/g, "");
  const esc = (v: string) => v.replace(/[\\%_]/g, (m) => "\\" + m);

  const rows = await db
    .select({
      id: s.clients.id, name: s.clients.name, phone: s.clients.phone, lang: s.clients.locale,
      visits: sql<number>`cast(count(${s.appointments.id}) as int)`,
      last: sql<string | null>`max(${s.appointments.date})`,
    })
    .from(s.clients)
    .leftJoin(s.appointments, and(eq(s.appointments.clientId, s.clients.id), ne(s.appointments.status, "cancelled")))
    .where(and(
      eq(s.clients.businessId, business.id),
      q ? or(ilike(s.clients.name, `%${esc(q)}%`), digits ? ilike(s.clients.phone, `%${digits}%`) : undefined) : undefined,
    ))
    .groupBy(s.clients.id)
    .orderBy(desc(sql`max(${s.appointments.date})`), desc(s.clients.createdAt))
    .limit(200);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title={t.clientsTitle} sub={t.clientsSub} />
      <form className="relative mb-5 max-w-sm">
        <Icon name="search" size={18} className="pointer-events-none absolute start-3 top-1/2 -translate-y-1/2 text-faint" />
        <input name="q" defaultValue={q} placeholder={t.search} aria-label={t.search}
          className="h-11 w-full rounded-lg border border-line-strong bg-white ps-10 pe-3 text-base shadow-xs placeholder:text-faint focus:border-brand focus:outline-none focus:ring-4 focus:ring-brand-100" />
      </form>
      {rows.length === 0 ? <Empty>{t.noClients}</Empty> : (
        <Card className="overflow-hidden">
          <div className="hidden grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_90px_minmax(0,1.4fr)_44px] gap-4 border-b border-line bg-soft px-5 py-3 text-xs font-semibold text-mute sm:grid">
            <span>{t.clientName}</span><span>{t.phone}</span><span>{t.visits}</span><span>{t.lastVisit}</span><span />
          </div>
          <ul className="divide-y divide-line">
            {rows.map((c) => (
              <li key={c.id} className="flex items-center gap-3 px-4 py-3.5 sm:grid sm:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_90px_minmax(0,1.4fr)_44px] sm:gap-4 sm:px-5">
                <div className="min-w-0 flex-1 sm:contents">
                  <b className="flex items-center gap-1.5 truncate font-semibold text-ink">{c.name}<span title={t.msgLang} className="rounded bg-soft-2 px-1.5 text-[10px] font-semibold text-mute">{c.lang === "he" ? "עב" : "ع"}</span></b>
                  <span className="block text-sm text-body"><span dir="ltr">{c.phone}</span></span>
                  <span className="text-xs text-mute sm:text-sm"><span className="sm:hidden">{t.visits}: </span>{c.visits}<span className="sm:hidden"> · {c.last ? formatDate(c.last, locale, { day: "numeric", month: "short" }) : "—"}</span></span>
                  <span className="hidden text-sm text-mute sm:block">{c.last ? formatDate(c.last, locale, { day: "numeric", month: "short", year: "numeric" }) : "—"}</span>
                </div>
                <a href={waLink(c.phone)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-success hover:bg-soft"><Icon name="wa" size={18} /></a>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
