import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";

const COOKIE = "booki_session";
const DAYS = 30;

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 864e5);
  await db.insert(s.sessions).values({ id: hashToken(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db.delete(s.sessions).where(eq(s.sessions.id, hashToken(token)));
  jar.delete(COOKIE);
}

export async function getUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const row = await db.query.sessions.findFirst({ where: eq(s.sessions.id, hashToken(token)), with: { user: true } });
  if (!row || row.expiresAt < new Date()) return null;
  return row.user;
}

export async function requireUser(next?: string) {
  const u = await getUser();
  if (!u) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return u;
}

/** Platform owners, by phone. ADMIN_PHONES="0501234567,0527654321". */
export function isAdmin(user: { phone: string } | null) {
  if (!user) return false;
  const list = (process.env.ADMIN_PHONES ?? (process.env.NODE_ENV !== "production" || process.env.BOOKI_DEMO === "1" ? "0500000000" : "")).split(",").map((x) => x.trim());
  return list.includes(user.phone);
}

export async function requireAdmin() {
  const u = await requireUser("/admin");
  if (!isAdmin(u)) redirect("/me");
  return u;
}

export async function getBusinessOf(userId: string) {
  return db.query.businesses.findFirst({ where: eq(s.businesses.ownerId, userId) });
}

/** The signed-in owner's business. One business per account for now. */
export type Member = {
  user: NonNullable<Awaited<ReturnType<typeof getUser>>>;
  business: NonNullable<Awaited<ReturnType<typeof getBusinessOf>>>;
  /** owner sees everything; staff see only their own calendar */
  role: "owner" | "staff";
  staffId: string | null;
};

/** The business this person works in: as its owner, or as an active staff member (matched by verified phone). */
export async function getMembership(user: Member["user"]): Promise<Member | null> {
  const own = await getBusinessOf(user.id);
  if (own) return { user, business: own, role: "owner", staffId: null };
  const st = await db.query.staff.findFirst({ where: and(eq(s.staff.phone, user.phone), eq(s.staff.active, true)), with: { business: true }, orderBy: [asc(s.staff.createdAt)] });
  if (st?.business) return { user, business: st.business, role: "staff", staffId: st.id };
  return null;
}

/** Owner or staff: the calendar. */
export async function requireMember(): Promise<Member> {
  const user = await requireUser("/dashboard");
  const m = await getMembership(user);
  if (!m) redirect("/onboarding");
  return m;
}

/** Owner only: services, staff, clients, settings. Staff are sent back to their calendar. */
export async function requireBusiness() {
  const user = await requireUser("/dashboard");
  const business = await getBusinessOf(user.id);
  if (!business) {
    if (await getMembership(user)) redirect("/dashboard");
    redirect("/onboarding");
  }
  return { user, business };
}
