import "server-only";
import { db, schema as s } from "@/db";
import { TRIAL_DAYS } from "./plans";

// Sun–Thu 09:00–19:00, Fri 09:00–14:00, Sat off
const DEFAULT_HOURS = [0, 1, 2, 3, 4].map((weekday) => ({ weekday, startMin: 540, endMin: 1140 })).concat([{ weekday: 5, startMin: 540, endMin: 840 }]);

/** Creates a business on a free trial, with its owner as the first staff member and default working hours. */
export async function insertBusiness(
  owner: { id: string; name: string; phone: string },
  b: { name: string; nameHe: string; slug: string; phone: string; city: string; cityHe: string; locale: string },
) {
  await db.transaction(async (tx) => {
    const [biz] = await tx.insert(s.businesses).values({ ownerId: owner.id, ...b, name: b.name || b.nameHe, trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 864e5) }).returning();
    const [m] = await tx.insert(s.staff).values({ businessId: biz.id, name: owner.name, phone: owner.phone, color: "sky" }).returning();
    await tx.insert(s.workingHours).values(DEFAULT_HOURS.map((h) => ({ ...h, staffId: m.id })));
  });
}
