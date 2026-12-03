// Demo data. Owner login: 0500000000 (also platform admin in dev) · customer: 0521111111 · booking page: /salon-ahmad
import { eq } from "drizzle-orm";
import * as s from "../src/db/schema";
import { TRIAL_DAYS } from "../src/lib/plans";

async function main() {
  const url = process.env.DATABASE_URL;
  let db: any, close: () => Promise<void>;
  if (url?.startsWith("postgres")) {
    const { drizzle } = await import("drizzle-orm/node-postgres");
    db = drizzle(url, { schema: s }); close = () => db.$client.end();
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const c = new PGlite(process.env.PGLITE_DIR ?? "./.data/pglite"); db = drizzle(c, { schema: s }); close = () => c.close();
  }
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());

  await db.delete(s.users).where(eq(s.users.phone, "0500000000"));
  await db.delete(s.users).where(eq(s.users.phone, "0521111111"));
  const [user] = await db.insert(s.users).values({ phone: "0500000000", name: "أحمد" }).returning();
  await db.insert(s.users).values({ phone: "0521111111", name: "محمد عودة" });
  const [biz] = await db.insert(s.businesses).values({
    ownerId: user.id, name: "صالون أحمد", nameHe: "מספרת אחמד", slug: "salon-ahmad", phone: "0501234567", city: "الناصرة", cityHe: "נצרת", address: "شارع بولس السادس 120", addressHe: "רחוב פאולוס השישי 120",
    about: "حلاقة رجالي وعناية باللحية. أهلاً وسهلاً فيكم!", aboutHe: "תספורת גברים וטיפוח זקן. ברוכים הבאים!", color: "#0f766e", coverColor: "#0f3d3e", instagram: "salon.ahmad", plan: "pro", trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 864e5),
  }).returning();

  const hours = [0, 1, 2, 3, 4].map((weekday) => ({ weekday, startMin: 540, endMin: 1140 })).concat([{ weekday: 5, startMin: 540, endMin: 840 }]);
  const team = await db.insert(s.staff).values([
    { businessId: biz.id, name: "أحمد", phone: user.phone, color: "sky", sortOrder: 0 },
    { businessId: biz.id, name: "رامي", phone: "0502222222", color: "mint", sortOrder: 1 },
    { businessId: biz.id, name: "لينا", phone: "0503333333", color: "lilac", sortOrder: 2 },
  ]).returning();
  for (const m of team) await db.insert(s.workingHours).values(hours.filter((h) => m.name !== "لينا" || h.weekday !== 2).map((h) => ({ ...h, staffId: m.id })));

  const svc = await db.insert(s.services).values([
    { businessId: biz.id, name: "قص شعر", nameHe: "תספורת", durationMin: 30, price: 60, sortOrder: 0 },
    { businessId: biz.id, name: "قص + لحية", nameHe: "תספורת + זקן", durationMin: 45, price: 80, sortOrder: 1 },
    { businessId: biz.id, name: "لحية", nameHe: "זקן", durationMin: 20, price: 35, sortOrder: 2 },
    { businessId: biz.id, name: "صبغة رجالي", nameHe: "צבע לגבר", durationMin: 60, price: 150, sortOrder: 3 },
    { businessId: biz.id, name: "قص أطفال", nameHe: "תספורת ילדים", durationMin: 30, price: 45, sortOrder: 4 },
  ]).returning();
  const by = Object.fromEntries(svc.map((x: any) => [x.name, x]));
  const people = [["محمد عودة", "0521111111"], ["يوسف خوري", "0522222222"], ["سامي حداد", "0523333333"], ["آدم", "0524444444"], ["خالد", "0525555555"], ["عمر", "0526666666"], ["رنا", "0527777777"]];
  const cl = await db.insert(s.clients).values(people.map(([name, phone]) => ({ businessId: biz.id, name, phone }))).returning();
  const [a, r, l] = team;
  const ap: [any, string, number, number, string, string][] = [
    [a, "قص + لحية", 0, 540, "confirmed", "online"], [a, "قص شعر", 1, 600, "booked", "online"], [a, "صبغة رجالي", 2, 675, "confirmed", "manual"],
    [r, "قص أطفال", 3, 570, "booked", "online"], [r, "لحية", 4, 645, "confirmed", "online"], [r, "قص شعر", 5, 720, "booked", "online"],
    [l, "صبغة رجالي", 6, 540, "confirmed", "manual"],
  ];
  await db.insert(s.appointments).values(ap.map(([st, name, c, start, status, source]) => ({
    businessId: biz.id, staffId: st.id, serviceId: by[name].id, clientId: cl[c].id, date: today, startMin: start, endMin: start + by[name].durationMin, price: by[name].price, status, source,
  })));
  // A couple of upcoming bookings for the demo customer (0521111111)
  const plus = (n: number) => { const d = new Date(today + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  await db.insert(s.appointments).values([
    { businessId: biz.id, staffId: a.id, serviceId: by["قص + لحية"].id, clientId: cl[0].id, date: plus(3), startMin: 600, endMin: 645, price: 80, status: "booked", source: "online" },
    { businessId: biz.id, staffId: r.id, serviceId: by["قص شعر"].id, clientId: cl[0].id, date: plus(-14), startMin: 660, endMin: 690, price: 60, status: "completed", source: "online" },
  ]);
  console.log("seeded /salon-ahmad for", today);
  await close();
}
main();
