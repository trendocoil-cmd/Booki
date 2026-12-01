"use server";
import { revalidatePath } from "next/cache";
import { and, count, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireBusiness } from "@/lib/auth";
import { getDict } from "@/lib/locale";
import type { FormState } from "./auth";

function parse(fd: FormData) {
  return {
    name: String(fd.get("name") ?? "").trim().slice(0, 80),
    nameHe: String(fd.get("nameHe") ?? "").trim().slice(0, 80),
    durationMin: Math.round(Number(fd.get("durationMin"))),
    price: Math.round(Number(fd.get("price"))),
  };
}
const valid = (v: ReturnType<typeof parse>) => !!(v.name || v.nameHe) && v.durationMin >= 5 && v.durationMin <= 600 && v.price >= 0 && v.price <= 100000;
const own = (id: string, businessId: string) => and(eq(s.services.id, id), eq(s.services.businessId, businessId));

export async function saveService(_: FormState, fd: FormData): Promise<FormState> {
  const { business } = await requireBusiness();
  const { t } = await getDict();
  const v = parse(fd);
  if (!v.name && !v.nameHe) return { error: t.needOneName };
  if (!valid(v)) return { error: t.required };
  const id = String(fd.get("id") ?? "");
  if (id) await db.update(s.services).set(v).where(own(id, business.id));
  else {
    const [{ n }] = await db.select({ n: count() }).from(s.services).where(eq(s.services.businessId, business.id));
    await db.insert(s.services).values({ ...v, businessId: business.id, sortOrder: n });
  }
  revalidatePath("/dashboard", "layout");
  return { fields: { ok: String(Date.now()) } };
}

export async function toggleService(id: string) {
  const { business } = await requireBusiness();
  const row = await db.query.services.findFirst({ where: own(id, business.id) });
  if (row) await db.update(s.services).set({ active: !row.active }).where(eq(s.services.id, id));
  revalidatePath("/dashboard", "layout");
}

/** Deletes a service that was never booked; otherwise hides it so the history stays intact. */
export async function deleteService(id: string) {
  const { business } = await requireBusiness();
  const [{ n }] = await db.select({ n: count() }).from(s.appointments).where(and(eq(s.appointments.serviceId, id), eq(s.appointments.businessId, business.id)));
  if (n) await db.update(s.services).set({ active: false }).where(own(id, business.id));
  else await db.delete(s.services).where(own(id, business.id));
  revalidatePath("/dashboard", "layout");
}
