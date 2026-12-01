"use client";
import { useState, useTransition } from "react";
import { leaveWaitlist } from "@/app/actions/waitlist";
import { btnClass } from "@/components/ui";

export function RemoveButton({ token, label, done }: { token: string; label: string; done: string }) {
  const [ok, setOk] = useState(false);
  const [pending, start] = useTransition();
  if (ok) return <p className="font-semibold text-success">✓ {done}</p>;
  return <button disabled={pending} onClick={() => start(async () => setOk(await leaveWaitlist(token)))} className={btnClass("danger", "lg", "w-full rounded-xl")}>{label}</button>;
}
