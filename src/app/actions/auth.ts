"use server";
import { createHash, randomBytes } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/db";
import { createSession, destroySession, getMembership, getUser, isAdmin } from "@/lib/auth";
import { checkCode, issueCode } from "@/lib/otp";
import { checkPassword, hashPassword, passwordProblem } from "@/lib/password";
import { smsDevMode } from "@/lib/sms";
import { sendLoginCode } from "@/lib/login-code";
import { allow } from "@/lib/ratelimit";
import { normalizePhone } from "@/lib/phone";
import { DICTS, fmt, isLocale } from "@/lib/i18n";

const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");

export type FormState = { error?: string; fields?: Record<string, string> } | undefined;
type Verified = { ok: false; error: string } | { ok: true; needName: true } | { ok: true; redirect: string; needPassword?: boolean; setupToken?: string };

const dict = (l: string) => DICTS[isLocale(l) ? l : "ar"];
const findUser = (phone: string) => db.query.users.findFirst({ where: eq(s.users.phone, phone) });

/** Safe in-app redirect target. */
function safeNext(next: string) {
  // only same-site paths: "//x" and "/\\x" are treated by browsers as another host
  return /^\/(?![\/\\])[^\s]*$/.test(next) && !next.includes("\\") ? next : "";
}

async function landing(user: { id: string; phone: string }, intent: string | undefined, next: string | undefined) {
  const n = safeNext(String(next ?? ""));
  if (n) return n;
  if (await isMember(user)) return "/dashboard";
  return intent === "business" ? "/onboarding" : "/me";
}

/** Business owners and the platform admin must have a password. */
async function needsPassword(user: { id: string; phone: string; passwordHash: string | null }, intent?: string) {
  if (user.passwordHash) return false;
  return intent === "business" || isAdmin(user) || (await isMember(user));
}
/** Owns a business or is an active staff member somewhere. */
async function isMember(user: { id: string; phone: string }) {
  return !!(await getMembership(user as Parameters<typeof getMembership>[0]));
}

/** First step: does this phone log in with a password (owners/admin) or with a code (WhatsApp/SMS)? */
export async function lookupPhone(phoneRaw: string, locale: string): Promise<{ ok: true; phone: string; method: "password" | "code" } | { ok: false; error: string }> {
  const phone = normalizePhone(String(phoneRaw));
  if (!phone) return { ok: false, error: dict(locale).invalidPhone };
  const user = await findUser(phone);
  return { ok: true, phone, method: user?.passwordHash ? "password" : "code" };
}

export async function loginWithPassword(input: { phone: string; password: string; next?: string; intent?: string; locale: string }): Promise<{ ok: false; error: string } | { ok: true; redirect: string }> {
  const t = dict(input.locale);
  const phone = normalizePhone(String(input.phone));
  if (!(await allow("pw", 30, 15))) return { ok: false, error: fmt(t.pwLocked, { m: 15 }) };
  const user = phone ? await findUser(phone) : null;
  if (!user || !user.passwordHash) return { ok: false, error: t.wrongPw };
  const r = await checkPassword(user, String(input.password));
  if (r === "wrong") return { ok: false, error: t.wrongPw };
  if (typeof r === "object") return { ok: false, error: fmt(t.pwLocked, { m: r.locked }) };
  await createSession(user.id);
  return { ok: true, redirect: await landing(user, input.intent, input.next) };
}

export async function sendCode(phoneRaw: string, locale: string): Promise<{ ok: true; phone: string; devCode?: string } | { ok: false; error: string }> {
  const t = dict(locale);
  const phone = normalizePhone(String(phoneRaw));
  if (!phone) return { ok: false, error: t.invalidPhone };
  // per-number limits live in issueCode; this stops one client spraying codes to many numbers
  if (!(await allow("sms", 12, 60))) return { ok: false, error: t.tooMany };
  const r = await issueCode(phone);
  if (!r.ok) return { ok: false, error: r.reason === "wait" ? fmt(t.waitResend, { s: r.waitSec ?? 30 }) : t.tooMany };
  const sent = await sendLoginCode(phone, r.code, isLocale(locale) ? locale : "ar", fmt(t.smsCode, { code: r.code }));
  if (!sent) return { ok: false, error: t.smsFailed };
  return { ok: true, phone, ...(smsDevMode() ? { devCode: r.code } : {}) };
}

/** Verifies the login code. `reset` = the person forgot their password and must choose a new one. */
export async function verifyCode(input: { phone: string; code: string; name?: string; intent?: string; next?: string; locale: string; reset?: boolean }): Promise<Verified> {
  const t = dict(input.locale);
  const phone = normalizePhone(String(input.phone));
  if (!phone) return { ok: false, error: t.invalidPhone };
  let user = await findUser(phone);
  const name = String(input.name ?? "").trim().slice(0, 80);
  // a staff member signing in for the first time: the owner already entered their name
  const staffName = !user && !name ? (await db.query.staff.findFirst({ where: eq(s.staff.phone, phone), columns: { name: true } }))?.name ?? "" : "";
  const needName = !user && !name && !staffName;

  const res = await checkCode(phone, String(input.code), !needName);
  if (res === "wrong") return { ok: false, error: t.wrongCode };
  if (res === "expired") return { ok: false, error: t.expiredCode };
  if (needName) return { ok: true, needName: true };

  const lang = isLocale(input.locale) ? input.locale : "ar";
  if (!user) [user] = await db.insert(s.users).values({ phone, name: name || staffName, locale: lang }).returning();
  else await db.update(s.users).set({ locale: lang, failedLogins: 0, lockedUntil: null }).where(eq(s.users.id, user.id));
  const redirectTo = await landing(user, input.intent, input.next);
  const needPassword = (!!input.reset && !!user.passwordHash) || (await needsPassword(user, input.intent));
  if (needPassword) {
    // No session yet: a short-lived setup token; the session starts only once a password is saved.
    const token = randomBytes(32).toString("base64url");
    await db.insert(s.sessions).values({ id: "setup:" + sha256(token), userId: user.id, expiresAt: new Date(Date.now() + 15 * 60_000) });
    return { ok: true, redirect: redirectTo, needPassword: true, setupToken: token };
  }
  await createSession(user.id);
  return { ok: true, redirect: redirectTo };
}

/** Sets the signed-in person's password (first time, or after "forgot password"). */
export async function setPassword(input: { password: string; confirm: string; locale: string; setupToken?: string }): Promise<{ ok: boolean; error?: string }> {
  const t = dict(input.locale);
  let userId: string | null = null;
  let setupId: string | null = null;
  if (input.setupToken) {
    setupId = "setup:" + sha256(String(input.setupToken));
    const row = await db.query.sessions.findFirst({ where: eq(s.sessions.id, setupId) });
    if (row && row.expiresAt > new Date()) userId = row.userId;
  } else {
    userId = (await getUser())?.id ?? null;
  }
  if (!userId) return { ok: false, error: t.expiredCode };
  const p = String(input.password);
  if (passwordProblem(p)) return { ok: false, error: t.shortPassword };
  if (p !== String(input.confirm)) return { ok: false, error: t.pwMismatch };
  await db.update(s.users).set({ passwordHash: await hashPassword(p), failedLogins: 0, lockedUntil: null }).where(eq(s.users.id, userId));
  if (setupId) {
    // new password → sign out every other device, then start this session
    await db.delete(s.sessions).where(eq(s.sessions.userId, userId));
    await createSession(userId);
  }
  return { ok: true };
}

/** Change password from settings (needs the current one). */
export async function changePassword(input: { current: string; password: string; confirm: string; locale: string }): Promise<{ ok: boolean; error?: string }> {
  const t = dict(input.locale);
  const user = await getUser();
  if (!user) return { ok: false, error: t.expiredCode };
  if (user.passwordHash) {
    const r = await checkPassword(user, String(input.current));
    if (r === "wrong") return { ok: false, error: t.wrongPw };
    if (typeof r === "object") return { ok: false, error: fmt(t.pwLocked, { m: r.locked }) };
  }
  const r = await setPassword({ password: input.password, confirm: input.confirm, locale: input.locale });
  if (r.ok) {
    // new password → every other device is signed out, this one stays
    const token = (await cookies()).get("booki_session")?.value;
    const keep = token ? sha256(token) : "";
    await db.delete(s.sessions).where(and(eq(s.sessions.userId, user.id), ne(s.sessions.id, keep)));
  }
  return r;
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
