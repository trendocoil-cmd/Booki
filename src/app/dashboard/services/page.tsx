import { asc, desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireBusiness } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import { ServicesManager } from "./manager";

export default async function ServicesPage() {
  const { business } = await requireBusiness();
  const { locale } = await getDict();
  const services = await db.query.services.findMany({ where: eq(s.services.businessId, business.id), orderBy: [desc(s.services.active), asc(s.services.sortOrder), asc(s.services.createdAt)] });
  return <ServicesManager locale={locale} services={services.map(({ id, name, nameHe, durationMin, price, active }) => ({ id, name, nameHe, durationMin, price, active }))} />;
}
