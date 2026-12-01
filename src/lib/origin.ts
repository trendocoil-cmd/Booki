import "server-only";
import { headers } from "next/headers";

/** Public base URL for links in messages: NEXT_PUBLIC_APP_URL, or the current request's host. */
export async function appOrigin() {
  if (process.env.NEXT_PUBLIC_APP_URL) return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "localhost:3000"}`;
}
