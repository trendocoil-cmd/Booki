"use server";
import { and, count, eq, gt } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { normalizePhone } from "@/lib/phone";
import { DICTS, isLocale } from "@/lib/i18n";

export async function sendContact(input: { name: string; phone: string; email: string; topic: number; body: string; locale: string }): Promise<{ ok: boolean; error?: string; field?: string }> {
  const t = DICTS[isLocale(input.locale) ? input.locale : "ar"];
  const name = String(input.name).trim().slice(0, 80);
  const phone = normalizePhone(String(input.phone));
  const email = String(input.email ?? "").trim().slice(0, 120);
  const body = String(input.body).trim().slice(0, 2000);
  const topic = DICTS.ar.topics[Number(input.topic)] ?? DICTS.ar.topics[0];
  if (name.length < 2) return { ok: false, error: t.nameRequired, field: "name" };
  if (!phone) return { ok: false, error: t.invalidPhone, field: "phone" };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: t.invalidEmail, field: "email" };
  if (body.length < 5) return { ok: false, error: t.required, field: "body" };
  const [{ n }] = await db.select({ n: count() }).from(s.contactMessages).where(and(eq(s.contactMessages.phone, phone), gt(s.contactMessages.createdAt, new Date(Date.now() - 3600_000))));
  if (n >= 3) return { ok: false, error: t.tooManyMsgs };
  await db.insert(s.contactMessages).values({ name, phone, email, topic, body });
  return { ok: true };
}
