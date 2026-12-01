import "server-only";
import { and, count, eq, gte, inArray } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { messageQuota } from "./plans";

/**
 * WhatsApp sending through Meta's official WhatsApp Cloud API.
 *
 * Environment:
 *   WHATSAPP_TOKEN        permanent access token (System User)
 *   WHATSAPP_PHONE_ID     the sender's phone-number ID
 * Without them every message is only logged (status "test") — handy locally.
 *
 * Messages a business starts (confirmation, reminder…) must use templates approved by Meta;
 * their exact texts are in docs/whatsapp-templates.md. Free text is only allowed as a reply
 * within 24h of the customer writing to us (e.g. after they press "confirm").
 */

export type Template = {
  name: string;                 // e.g. "booki_reminder"
  lang: "ar" | "he";
  body: string[];               // {{1}}, {{2}}, … of the body
  buttons?: ({ type: "url"; suffix: string } | { type: "reply"; payload: string })[]; // in template order
};

type Send = { businessId: string | null; phone: string; kind: string; body: string; template?: Template; reply?: boolean };

const GRAPH = "https://graph.facebook.com/v21.0";
export const whatsappLive = () => !!(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_ID);
const to972 = (phone: string) => "972" + phone.replace(/\D/g, "").replace(/^0/, "");

/** Messages counted against a business's monthly quota this month. */
export async function messagesThisMonth(businessId: string) {
  const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
  const [{ n }] = await db.select({ n: count() }).from(s.messages)
    .where(and(eq(s.messages.businessId, businessId), gte(s.messages.createdAt, start), inArray(s.messages.status, ["sent", "test"])));
  return n;
}

export async function sendWhatsApp(o: Send): Promise<boolean> {
  // monthly quota per plan (replies to the customer's own button press are not counted against it)
  if (o.businessId && !o.reply) {
    const b = await db.query.businesses.findFirst({ where: eq(s.businesses.id, o.businessId), columns: { plan: true } });
    if (b && (await messagesThisMonth(o.businessId)) >= messageQuota(b)) {
      await log(o, "quota", null, "monthly quota reached");
      return false;
    }
  }
  if (!whatsappLive()) {
    console.log(`[whatsapp:test] to ${o.phone} (${o.template?.name ?? "text"})\n${o.body}`);
    await log(o, "test");
    return true;
  }
  const payload = o.template && !o.reply ? templatePayload(o.phone, o.template) : { messaging_product: "whatsapp", to: to972(o.phone), type: "text", text: { body: o.body, preview_url: false } };
  try {
    const res = await fetch(`${GRAPH}/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { await log(o, "failed", null, JSON.stringify(data?.error ?? data).slice(0, 500)); return false; }
    await log(o, "sent", data?.messages?.[0]?.id ?? null);
    return true;
  } catch (e) {
    await log(o, "failed", null, String(e).slice(0, 500));
    return false;
  }
}

function templatePayload(phone: string, t: Template) {
  const components: object[] = [{ type: "body", parameters: t.body.map((text) => ({ type: "text", text: clean(text) })) }];
  (t.buttons ?? []).forEach((b, i) => components.push(b.type === "url"
    ? { type: "button", sub_type: "url", index: String(i), parameters: [{ type: "text", text: b.suffix }] }
    : { type: "button", sub_type: "quick_reply", index: String(i), parameters: [{ type: "payload", payload: b.payload }] }));
  return { messaging_product: "whatsapp", to: to972(phone), type: "template", template: { name: t.name, language: { code: t.lang }, components } };
}

// template parameters may not contain new lines, tabs or 4+ spaces
const clean = (v: string) => v.replace(/[\n\t]+/g, " ").replace(/ {4,}/g, "   ").trim() || "-";

async function log(o: Send, status: "sent" | "test" | "failed" | "quota", providerId: string | null = null, error: string | null = null) {
  await db.insert(s.messages).values({ businessId: o.businessId, phone: o.phone, kind: o.kind, body: o.body, status, providerId, error });
}
