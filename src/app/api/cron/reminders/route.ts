import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { runScheduled } from "@/lib/notify";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Reminders + auto-release. Call every 10 minutes:
 *   Vercel Cron (vercel.json) sends "Authorization: Bearer $CRON_SECRET" by itself;
 *   any other scheduler (cron-job.org, Supabase pg_cron) must send the same header.
 */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === "production" && process.env.BOOKI_DEMO !== "1") return NextResponse.json({ error: "CRON_SECRET not set" }, { status: 500 });
  } else {
    const got = Buffer.from(req.headers.get("authorization") ?? "");
    const want = Buffer.from(`Bearer ${secret}`);
    if (got.length !== want.length || !timingSafeEqual(got, want)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const r = await runScheduled();
  return NextResponse.json({ ok: true, ...r, at: new Date().toISOString() });
}
