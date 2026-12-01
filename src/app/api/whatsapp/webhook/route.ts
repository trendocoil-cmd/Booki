import { NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { confirmVisit, replyAfterConfirm, TOKEN_RE, visitByToken } from "@/lib/notify";

export const dynamic = "force-dynamic";

/**
 * WhatsApp Cloud API webhook (Meta App → WhatsApp → Configuration):
 *   Callback URL  https://<site>/api/whatsapp/webhook
 *   Verify token  = WHATSAPP_VERIFY_TOKEN
 *   Subscribe to  "messages"
 * Every POST is checked against WHATSAPP_APP_SECRET (X-Hub-Signature-256).
 */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const ok = process.env.WHATSAPP_VERIFY_TOKEN && u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === process.env.WHATSAPP_VERIFY_TOKEN;
  return ok ? new Response(u.searchParams.get("hub.challenge") ?? "", { status: 200 }) : new Response("forbidden", { status: 403 });
}

type Msg = { from: string; type: string; button?: { payload?: string }; interactive?: { button_reply?: { id?: string } } };
type Status = { id: string; status: string; errors?: { title?: string; message?: string }[] };

export async function POST(req: Request) {
  const raw = await req.text();
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return new Response("not configured", { status: 500 });
  const sig = Buffer.from(req.headers.get("x-hub-signature-256") ?? "");
  const want = Buffer.from("sha256=" + createHmac("sha256", secret).update(raw).digest("hex"));
  if (sig.length !== want.length || !timingSafeEqual(sig, want)) return new Response("bad signature", { status: 401 });

  let body: { entry?: { changes?: { value?: { messages?: Msg[]; statuses?: Status[] } }[] }[] };
  try { body = JSON.parse(raw); } catch { return new Response("bad json", { status: 400 }); }

  for (const entry of body.entry ?? []) for (const ch of entry.changes ?? []) {
    // delivery reports: mark failed sends
    for (const st of ch.value?.statuses ?? []) {
      if (st.status === "failed") await db.update(s.messages).set({ status: "failed", error: (st.errors?.[0]?.message ?? st.errors?.[0]?.title ?? "failed").slice(0, 500) }).where(eq(s.messages.providerId, st.id));
    }
    // "confirm" button on the reminder
    for (const m of ch.value?.messages ?? []) {
      const payload = m.button?.payload ?? m.interactive?.button_reply?.id ?? "";
      const [action, token] = payload.split(":");
      if (action !== "CONFIRM" || !TOKEN_RE.test(token ?? "")) continue;
      const v = await visitByToken(token);
      // only the customer's own number can confirm their visit
      if (!v || "972" + v.client.phone.replace(/^0/, "") !== m.from.replace(/\D/g, "")) continue;
      await confirmVisit(token);
      await replyAfterConfirm(token);
    }
  }
  return NextResponse.json({ ok: true });
}
