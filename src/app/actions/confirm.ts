"use server";
import { revalidatePath } from "next/cache";
import { cancelVisit, confirmVisit, TOKEN_RE } from "@/lib/notify";

/** The customer's private link (/c/<token>): confirm attendance or cancel. */
export async function confirmByToken(token: string) {
  const tk = String(token);
  if (!TOKEN_RE.test(tk)) return "missing" as const;
  const r = await confirmVisit(tk);
  revalidatePath(`/c/${tk}`); revalidatePath("/dashboard");
  return r;
}

export async function cancelByToken(token: string) {
  const tk = String(token);
  if (!TOKEN_RE.test(tk)) return "missing" as const;
  const r = await cancelVisit(tk);
  revalidatePath(`/c/${tk}`); revalidatePath("/dashboard");
  return r;
}
