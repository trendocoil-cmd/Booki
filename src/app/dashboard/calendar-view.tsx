"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useState, useTransition } from "react";
import { createManualAppointment, removeWaitlistEntry, setAppointmentStatus } from "@/app/actions/appointments";
import { DICTS, fmt, type Locale } from "@/lib/i18n";
import { formatDate, hhmm } from "@/lib/time";
import { waLink } from "@/lib/phone";
import { Icon } from "@/components/icons";
import { Dialog } from "@/components/dialog";
import { Alert, btnClass, Button, cx, Field, Input, Select, Textarea } from "@/components/ui";
import { Submit } from "@/components/submit";

type Staff = { id: string; name: string; color: string; hours: { startMin: number; endMin: number; breakStartMin: number | null; breakEndMin: number | null } | null };
type Service = { id: string; name: string; durationMin: number; price: number };
type Appt = { id: string; staffId: string; startMin: number; endMin: number; status: string; source: string; note: string; price: number; confirmed: boolean; reminded: boolean; client: { name: string; phone: string; locale: string }; service: string };

const PX = 80; // pixels per hour

export function CalendarView(p: {
  role: "owner" | "staff";
  locale: Locale; bizNames: { ar: string; he: string }; date: string; today: string; prev: string; next: string; title: string; nowMin: number | null;
  staff: Staff[]; services: Service[]; appts: Appt[];
  waitlist: { id: string; name: string; phone: string; part: string; notified: boolean; services: string }[];
}) {
  const t = DICTS[p.locale];
  const router = useRouter();
  const [newOpen, setNewOpen] = useState(false);
  const [prefill, setPrefill] = useState<{ staffId?: string; time?: string }>({});
  const [selected, setSelected] = useState<Appt | null>(null);
  const [wlOpen, setWlOpen] = useState(false);
  const [focus, setFocus] = useState<string | null>(null); // phones: show one staff member at a time
  const [narrow, setNarrow] = useState(false);
  useEffect(() => { const mq = window.matchMedia("(max-width: 639px)"); const f = () => setNarrow(mq.matches); f(); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f); }, []);
  const shown = narrow && p.staff.length > 1 ? p.staff.filter((s) => s.id === (focus ?? p.staff[0].id)) : p.staff;

  const live = p.appts.filter((a) => a.status !== "cancelled");
  const revenue = live.reduce((s, a) => s + a.price, 0);
  const online = live.filter((a) => a.source === "online").length;

  const [startH, endH] = useMemo(() => {
    const mins = [9 * 60, ...p.staff.flatMap((s) => (s.hours ? [s.hours.startMin] : [])), ...p.appts.map((a) => a.startMin)];
    const maxs = [19 * 60, ...p.staff.flatMap((s) => (s.hours ? [s.hours.endMin] : [])), ...p.appts.map((a) => a.endMin)];
    return [Math.max(0, Math.floor(Math.min(...mins) / 60)), Math.min(24, Math.ceil(Math.max(...maxs) / 60))];
  }, [p.staff, p.appts]);
  const hours = Array.from({ length: endH - startH }, (_, i) => startH + i);
  const top = (min: number) => ((min - startH * 60) / 60) * PX;
  const height = (endH - startH) * PX;

  const openNew = (staffId?: string, time?: string) => { setPrefill({ staffId, time }); setNewOpen(true); };
  const onColumnClick = (e: React.MouseEvent<HTMLDivElement>, staffId: string) => {
    if ((e.target as HTMLElement).closest("[data-appt]")) return;
    const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
    const min = Math.floor(((y / PX) * 60 + startH * 60) / 15) * 15;
    openNew(staffId, hhmm(Math.min(min, 23 * 60 + 45)));
  };

  return (
    <div className="grid gap-5">
      {/* toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex overflow-hidden rounded-lg border border-line-strong shadow-xs">
            <Link href={`/dashboard?date=${p.prev}`} aria-label={t.prevDay} className="grid size-10 place-items-center bg-white text-body hover:bg-soft"><Icon name="chevR" size={18} /></Link>
            <Link href="/dashboard" className={cx("grid h-10 place-items-center border-x border-line-strong px-3.5 text-sm font-semibold hover:bg-soft", p.date === p.today ? "bg-soft text-ink" : "bg-white text-body")}>{t.today}</Link>
            <Link href={`/dashboard?date=${p.next}`} aria-label={t.nextDay} className="grid size-10 place-items-center bg-white text-body hover:bg-soft"><Icon name="chevL" size={18} /></Link>
          </div>
          <label className="relative">
            <h1 className="cursor-pointer text-xl font-bold sm:text-2xl">{p.title}</h1>
            <input type="date" value={p.date} onChange={(e) => e.target.value && router.push(`/dashboard?date=${e.target.value}`)}
              aria-label={t.date} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        </div>
        <div className="flex gap-2">
          {p.role === "owner" && <Button variant="secondary" onClick={() => setWlOpen(true)}><Icon name="clock" size={17} />{t.wlOwnerTitle}{p.waitlist.length > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-brand px-1.5 text-xs text-white">{p.waitlist.length}</span>}</Button>}
          <Button onClick={() => openNew()} disabled={!p.services.length || !p.staff.length}><Icon name="plus" size={18} stroke={2.2} />{t.newAppt}</Button>
        </div>
      </div>

      {!p.services.length && (
        <Alert tone="info"><span className="flex flex-wrap items-center justify-between gap-3">{t.noServicesYet}<Link href="/dashboard/services" className={btnClass("primary", "sm")}>{t.goServices}</Link></span></Alert>
      )}

      {/* stats */}
      <div className="grid grid-cols-3 gap-3">
        <Stat label={t.statAppts} value={String(live.length)} />
        <Stat label={t.statRevenue} value={`₪${revenue.toLocaleString("en")}`} />
        <Stat label={t.statOnline} value={String(online)} />
      </div>

      {narrow && p.staff.length > 1 && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist">
          {p.staff.map((s) => {
            const on = (focus ?? p.staff[0].id) === s.id;
            const n = p.appts.filter((a) => a.staffId === s.id && a.status !== "cancelled").length;
            return (
              <button key={s.id} role="tab" aria-selected={on} onClick={() => setFocus(s.id)}
                className={cx("inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition", on ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-body")}>
                <span className={cx("tint-" + s.color, "size-2.5 rounded-full")} style={{ background: "var(--t-bd)" }} />{s.name}
                <span className={cx("rounded-full px-1.5 text-xs", on ? "bg-white/20" : "bg-soft-2 text-mute")}>{n}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* day grid */}
      <div className="overflow-x-auto rounded-2xl border border-line bg-white shadow-xs">
        <div className="grid min-w-full" style={{ gridTemplateColumns: `52px repeat(${Math.max(shown.length, 1)}, minmax(${narrow ? 0 : 170}px, 1fr))` }}>
          <div className="sticky start-0 z-20 border-b border-e border-line bg-soft" />
          {shown.map((s) => (
            <div key={s.id} className="flex h-12 items-center gap-2 border-b border-e border-line bg-soft px-3 last:border-e-0">
              <span className={cx("tint-" + s.color, "grid size-7 place-items-center rounded-md text-xs font-bold")} style={{ background: "var(--t-bg)", color: "var(--t-bd)" }}>{s.name.charAt(0)}</span>
              <span className="truncate text-sm font-semibold text-ink">{s.name}</span>
              {!s.hours && <span className="ms-auto text-xs text-faint">{t.noStaffHours}</span>}
            </div>
          ))}

          <div className="sticky start-0 z-10 border-e border-line bg-white" style={{ height }}>
            {hours.map((h) => <div key={h} className="ltr h-20 pt-1 text-center text-[11px] text-faint">{hhmm(h * 60)}</div>)}
          </div>

          {shown.map((s) => (
            <div key={s.id} onClick={(e) => onColumnClick(e, s.id)} className="relative cursor-copy border-e border-line last:border-e-0"
              style={{ height, backgroundImage: `repeating-linear-gradient(to bottom, transparent 0 ${PX - 1}px, var(--color-line) ${PX - 1}px ${PX}px)` }}>
              {/* shaded off-hours */}
              {s.hours ? (
                <>
                  <OffBlock top={0} h={top(s.hours.startMin)} />
                  <OffBlock top={top(s.hours.endMin)} h={height - top(s.hours.endMin)} />
                  {s.hours.breakStartMin != null && s.hours.breakEndMin != null && (
                    <OffBlock top={top(s.hours.breakStartMin)} h={top(s.hours.breakEndMin) - top(s.hours.breakStartMin)}
                      label={`${t.breakLabel} · \u2066${hhmm(s.hours.breakStartMin)}–${hhmm(s.hours.breakEndMin)}\u2069`} />
                  )}
                </>
              ) : <OffBlock top={0} h={height} />}

              {p.appts.filter((a) => a.staffId === s.id).map((a) => {
                const h = Math.max(((a.endMin - a.startMin) / 60) * PX - 4, 22);
                const off = a.status === "cancelled" || a.status === "no_show";
                return (
                  <button key={a.id} data-appt onClick={() => setSelected(a)}
                    className={cx("tint-" + s.color, "absolute inset-x-1.5 flex flex-col overflow-hidden rounded-lg border-s-[3px] px-2.5 text-start text-xs leading-[1.45] transition hover:brightness-[.97] hover:shadow-card", h < 52 ? "justify-center" : "py-1.5", off && "opacity-50")}
                    style={{ top: top(a.startMin) + 2, height: h, background: "var(--t-bg)", color: "var(--t-fg)", borderColor: "var(--t-bd)" }}>
                    <span className={cx("block truncate font-semibold", a.status === "cancelled" && "line-through")}>
                      {a.confirmed && !off && <svg aria-label={t.confirmedChip} className="me-1 inline size-3.5 -translate-y-px" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                      {a.client.name}{h < 52 ? <span className="font-normal opacity-80"> · {a.service}</span> : null}</span>
                    {h >= 52 && <span className="block truncate opacity-80">{a.service}</span>}
                    {h >= 72 && <span className="ltr block opacity-70">{hhmm(a.startMin)}–{hhmm(a.endMin)}</span>}
                  </button>
                );
              })}

              {p.nowMin != null && p.nowMin >= startH * 60 && p.nowMin <= endH * 60 && (
                <div className="pointer-events-none absolute inset-x-0 z-10 border-t-[1.5px] border-red-500" style={{ top: top(p.nowMin) }}>
                  <span className="absolute -top-[4.5px] start-0 size-2 rounded-full bg-red-500" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <Dialog open={wlOpen} onClose={() => setWlOpen(false)} title={`${t.wlOwnerTitle} · ${p.title}`} closeLabel={t.close}>
        {p.waitlist.length === 0 ? <p className="py-6 text-center text-mute">{t.wlEmpty}</p> : (
          <ul className="divide-y divide-line">
            {p.waitlist.map((w) => (
              <li key={w.id} className="flex items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <b className="block text-ink">{w.name}</b>
                  <span className="text-sm text-mute">{({ morning: t.morning, noon: t.noon, evening: t.evening } as Record<string, string>)[w.part]} · {w.services}</span>
                  <span className={cx("ms-2 rounded-full px-2 py-0.5 text-xs font-semibold", w.notified ? "bg-[#ecfaf1] text-success" : "bg-soft-2 text-mute")}>{w.notified ? t.wlNotified : t.wlWaiting}</span>
                </div>
                <a href={waLink(w.phone)} target="_blank" rel="noreferrer" aria-label="WhatsApp" className="grid size-9 place-items-center rounded-full border border-line text-success"><Icon name="wa" size={17} /></a>
                <button onClick={() => removeWaitlistEntry(w.id)} className="h-9 rounded-lg px-2 text-sm text-mute hover:bg-soft hover:text-danger">{t.wlRemove}</button>
              </li>
            ))}
          </ul>
        )}
      </Dialog>
      <NewAppointment open={newOpen} onClose={() => setNewOpen(false)} locale={p.locale} date={p.date} staff={p.staff} services={p.services} prefill={prefill} />
      <AppointmentDetails appt={selected} onClose={() => setSelected(null)} locale={p.locale} bizNames={p.bizNames} date={p.date} title={p.title} staff={p.staff} />
    </div>
  );
}

function OffBlock({ top, h, label }: { top: number; h: number; label?: string }) {
  if (h <= 0) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0" style={{ top, height: h, background: "repeating-linear-gradient(135deg, #f6f8fc 0 6px, #eef2f8 6px 7px)" }}>
      {label && <span className="absolute inset-x-1.5 top-1.5 truncate rounded-md bg-white/85 px-2 py-0.5 text-center text-[11px] font-semibold text-mute">{label}</span>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-line bg-white px-4 py-3 shadow-xs">
      <small className="block truncate text-xs text-mute">{label}</small>
      <b className="text-xl font-semibold text-ink">{value}</b>
    </div>
  );
}

function NewAppointment({ open, onClose, locale, date, staff, services, prefill }: { open: boolean; onClose: () => void; locale: Locale; date: string; staff: Staff[]; services: Service[]; prefill: { staffId?: string; time?: string } }) {
  const t = DICTS[locale];
  const [state, action] = useActionState(createManualAppointment, undefined);
  const [formKey, setFormKey] = useState(0);
  useEffect(() => { if (state?.fields?.ok) { onClose(); setFormKey((k) => k + 1); } }, [state]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Dialog open={open} onClose={onClose} title={t.newAppt} closeLabel={t.close}>
      <form key={formKey + (prefill.staffId ?? "") + (prefill.time ?? "")} action={action} className="grid gap-4">
        {state?.error && <Alert>{state.error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t.clientName} htmlFor="n-name"><Input id="n-name" name="name" required autoFocus /></Field>
          <Field label={t.clientPhone} htmlFor="n-phone"><Input id="n-phone" name="phone" type="tel" dir="ltr" inputMode="tel" placeholder="050-000-0000" required /></Field>
        </div>
        <Field label={t.service} htmlFor="n-svc">
          <Select id="n-svc" name="serviceId" required>
            {services.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.durationMin} {t.min} · ₪{s.price}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={t.staffMember} htmlFor="n-staff">
            <Select id="n-staff" name="staffId" defaultValue={prefill.staffId ?? staff[0]?.id}>
              {staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          </Field>
          <Field label={t.date} htmlFor="n-date"><Input id="n-date" name="date" type="date" defaultValue={date} required /></Field>
          <Field label={t.time} htmlFor="n-time"><Input id="n-time" name="time" type="time" step={300} defaultValue={prefill.time ?? "10:00"} required /></Field>
        </div>
        <Field label={t.msgLang} htmlFor="n-lang">
          <Select id="n-lang" name="lang" defaultValue={locale}><option value="ar">{t.langName_ar}</option><option value="he">{t.langName_he}</option></Select>
        </Field>
        <Field label={<>{t.note} <span className="font-normal text-faint">({t.optional})</span></>} htmlFor="n-note"><Textarea id="n-note" name="note" rows={2} /></Field>
        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose}>{t.cancel}</Button>
          <Submit>{t.createAppt}</Submit>
        </div>
      </form>
    </Dialog>
  );
}

function AppointmentDetails({ appt, onClose, locale, bizNames, date, title, staff }: { appt: Appt | null; onClose: () => void; locale: Locale; bizNames: { ar: string; he: string }; date: string; title: string; staff: Staff[] }) {
  const t = DICTS[locale];
  const [pending, start] = useTransition();
  const [status, setStatus] = useState(appt?.status);
  useEffect(() => setStatus(appt?.status), [appt]);
  if (!appt) return <Dialog open={false} onClose={onClose} title="">{null}</Dialog>;

  const change = (s: string) => start(async () => { await setAppointmentStatus(appt.id, s); setStatus(s); if (s === "cancelled") onClose(); });
  // the reminder goes out in the client's language
  const lang: Locale = appt.client.locale === "he" ? "he" : "ar";
  const reminder = fmt(DICTS[lang].reminderText, { name: appt.client.name.split(" ")[0], biz: bizNames[lang], date: formatDate(date, lang), time: hhmm(appt.startMin) });
  const who = staff.find((s) => s.id === appt.staffId);
  const statusKey = ("st_" + status) as keyof typeof t;

  return (
    <Dialog open onClose={onClose} title={t.apptDetails} closeLabel={t.close}>
      <div className="grid gap-5">
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-0.5">
            <b className="text-lg text-ink">{appt.client.name}</b>
            <a href={`tel:${appt.client.phone}`} dir="ltr" className="justify-self-start text-sm text-brand hover:underline">{appt.client.phone}</a>
          </div>
          <span className="rounded-full bg-soft-2 px-2.5 py-1 text-xs font-semibold text-ink">{String(t[statusKey] ?? status)}</span>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl border border-line bg-soft p-4 text-sm">
          <div><dt className="text-mute">{t.service}</dt><dd className="font-medium text-ink">{appt.service}</dd></div>
          <div><dt className="text-mute">{t.staffMember}</dt><dd className="font-medium text-ink">{who?.name}</dd></div>
          <div><dt className="text-mute">{t.date}</dt><dd className="font-medium text-ink">{title}</dd></div>
          <div><dt className="text-mute">{t.time}</dt><dd className="ltr font-medium text-ink">{hhmm(appt.startMin)}–{hhmm(appt.endMin)}</dd></div>
          <div><dt className="text-mute">{t.priceLabel}</dt><dd className="font-medium text-ink">₪{appt.price}</dd></div>
          <div><dt className="text-mute">&nbsp;</dt><dd className="font-medium text-ink">{appt.source === "online" ? t.src_online : t.src_manual}</dd></div>
          {appt.status !== "cancelled" && (appt.confirmed || appt.reminded) && (
            <div className="col-span-2"><dd className={cx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold", appt.confirmed ? "bg-[#ecfaf1] text-success" : "bg-amber-50 text-amber-800")}>
              <Icon name={appt.confirmed ? "check" : "clock"} size={13} />{appt.confirmed ? t.confirmedChip : t.pendingChip}
            </dd></div>
          )}
          {appt.note && <div className="col-span-2"><dt className="text-mute">{t.note}</dt><dd className="text-ink">{appt.note}</dd></div>}
        </dl>
        <a href={waLink(appt.client.phone, reminder)} target="_blank" rel="noreferrer" className={btnClass("secondary", "md", "w-full")}>
          <Icon name="wa" size={18} />{t.sendReminder}
        </a>
        <div className="grid grid-cols-3 gap-2">
          {(["confirmed", "completed", "no_show"] as const).map((s) => (
            <Button key={s} variant={status === s ? "primary" : "secondary"} size="sm" disabled={pending} onClick={() => change(s)}>
              {s === "confirmed" ? t.markConfirmed : s === "completed" ? t.markCompleted : t.markNoShow}
            </Button>
          ))}
        </div>
        {status !== "cancelled" && <Button variant="danger" disabled={pending} onClick={() => change("cancelled")}>{t.cancelAppt}</Button>}
        <input type="hidden" value={date} readOnly />
      </div>
    </Dialog>
  );
}
