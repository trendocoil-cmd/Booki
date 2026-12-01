import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireBusiness } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { StaffManager } from "./manager";
import { staffLimit } from "@/lib/plans";

export default async function StaffPage() {
  const { business, user } = await requireBusiness();
  const { locale } = await getDict();
  const staff = await db.query.staff.findMany({ where: eq(s.staff.businessId, business.id), with: { hours: true }, orderBy: [asc(s.staff.sortOrder), asc(s.staff.createdAt)] });
  const phones = staff.map((m) => m.phone).filter(Boolean);
  const joined = new Set(phones.length ? (await db.query.users.findMany({ where: and(inArray(s.users.phone, phones), isNotNull(s.users.passwordHash)), columns: { phone: true } })).map((u) => u.phone) : []);
  return (
    <StaffManager locale={locale} limit={Number.isFinite(staffLimit(business)) ? staffLimit(business) : null}
      staff={staff.map((m) => ({ id: m.id, name: m.name, phone: m.phone, owner: m.phone === user.phone, joined: joined.has(m.phone), color: m.color, active: m.active, hours: m.hours.map(({ weekday, startMin, endMin, breakStartMin, breakEndMin }) => ({ weekday, startMin, endMin, breakStartMin, breakEndMin })) }))} />
  );
}
