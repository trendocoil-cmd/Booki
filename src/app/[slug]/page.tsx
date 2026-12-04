import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getLocaleChoice } from "@/lib/locale";
import { getUser } from "@/lib/auth";
import { DICTS, fmt, isLocale } from "@/lib/i18n";
import { addDays, formatDate, hhmm, nowMinutesLocal, todayLocal } from "@/lib/time";
import { openState } from "@/lib/open";
import { svcName } from "@/lib/names";
import { acceptsBookings, hasProFeatures } from "@/lib/plans";
import { isValidSlug } from "@/lib/slug";
import { BookingFlow } from "./booking-flow";
import { withinLimit } from "@/lib/staff-limit";
import { bizAbout, bizAddress, bizCity, bizName } from "@/lib/names";

async function load(slug: string) {
  if (!isValidSlug(slug)) return null;
  return db.query.businesses.findFirst({
    where: eq(s.businesses.slug, slug),
    with: {
      services: { where: eq(s.services.active, true), orderBy: [asc(s.services.sortOrder), asc(s.services.createdAt)], with: { staff: true } },
      staff: { where: eq(s.staff.active, true), orderBy: [asc(s.staff.sortOrder), asc(s.staff.createdAt)], with: { hours: true } },
    },
  });
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const b = await load((await params).slug);
  return b ? { title: `${bizName(b, (await getLocaleChoice()) ?? b.locale)} · Booki`, description: bizAbout(b, (await getLocaleChoice()) ?? b.locale) || bizCity(b, (await getLocaleChoice()) ?? b.locale) } : {};
}

export default async function BookingPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ d?: string; t?: string; s?: string; st?: string }> }) {
  const b = await load((await params).slug);
  if (!b || b.status !== "active") notFound();
  const closed = !acceptsBookings(b);
  const sp = await searchParams;
  const team = withinLimit(b.staff, b);
  const prefill = sp.d && sp.s ? { date: sp.d, time: Number(sp.t ?? NaN), services: sp.s.split(",").filter((id) => b.services.some((x) => x.id === id)), staffId: sp.st && team.some((m) => m.id === sp.st) ? sp.st : null } : null;
  const user = await getUser();
  const choice = await getLocaleChoice();
  const locale = choice ?? (isLocale(b.locale) ? b.locale : "ar");
  const today = todayLocal();
  const t = DICTS[locale];
  const st = openState(team.flatMap((m) => m.hours), today, nowMinutesLocal());
  const status = st.open
    ? { open: true, text: `${t.openNow} · ${fmt(t.closesAt, { t: hhmm(st.closes) })}` }
    : { open: false, text: st.next ? `${t.closedNow} · ${fmt(t.opensAt, { d: st.next.date === today ? "" : st.next.date === addDays(today, 1) ? t.tomorrow : formatDate(st.next.date, locale, { weekday: "long" }), t: hhmm(st.next.start) }).replace("  ", " ")}` : t.closedNow };

  return (
    <BookingFlow
      locale={locale}
      biz={{ slug: b.slug, name: bizName(b, locale), city: bizCity(b, locale), address: bizAddress(b, locale), about: bizAbout(b, locale), phone: b.phone, color: b.color, logo: b.logo, cover: b.cover, coverColor: b.coverColor, instagram: b.instagram, waze: b.waze }}
      services={b.services.map((x) => ({ id: x.id, name: svcName(x, locale), durationMin: x.durationMin, price: x.price, staffIds: x.staff.map((y) => y.staffId) }))}
      staff={team.map((m) => ({ id: m.id, name: m.name, color: m.color, weekdays: m.hours.map((h) => h.weekday) }))}
      today={today}
      status={status}
      closed={closed}
      waitlist={hasProFeatures(b)}
      prefill={prefill}
      user={user ? { name: user.name, phone: user.phone } : null}
    />
  );
}
