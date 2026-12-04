"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { book, getDays, getDaySlots, getEarliest, joinWaitlist } from "@/app/actions/booking";
import { DICTS, fmt, type Locale } from "@/lib/i18n";
import type { Part } from "@/lib/parts";
import { addDays, formatDate, hhmm, weekdayOf } from "@/lib/time";
import { waLink } from "@/lib/phone";
import { googleCalendarUrl } from "@/lib/gcal";
import { Icon } from "@/components/icons";
import { LangSwitch } from "@/components/lang-switch";
import { Alert, btnClass, cx, Input, Textarea } from "@/components/ui";
import { BusinessHero, type HeroBiz } from "@/components/business-hero";
import { Ticket, type TicketData } from "@/components/ticket";
import { ShareButton } from "@/components/share-button";
import { BizAvatar } from "@/components/dash-nav";

type Biz = HeroBiz & { slug: string };
type Service = { id: string; name: string; durationMin: number; price: number; staffIds: string[] };
type Staff = { id: string; name: string; color: string; weekdays: number[] };
const DAYS = 21;
type Step = "what" | "who" | "when" | "details";

export function BookingFlow({ locale, biz, services, staff, today, user, status, closed = false, waitlist = false, prefill = null }: {
  locale: Locale; biz: Biz; services: Service[]; staff: Staff[]; today: string; user: { name: string; phone: string } | null; status: { open: boolean; text: string }; closed?: boolean; waitlist?: boolean;
  prefill?: { date: string; time: number; services: string[]; staffId: string | null } | null;
}) {
  const t = DICTS[locale];
  const [picked, setPicked] = useState<string[]>(prefill?.services ?? []);
  const [staffId, setStaffId] = useState<string | null>(prefill?.staffId ?? null);
  const [openDays, setOpenDays] = useState<Set<string> | null>(null);
  const [date, setDate] = useState<string | null>(prefill && prefill.date >= today ? prefill.date : null);
  const [times, setTimes] = useState<number[] | null>(null);
  const [time, setTime] = useState<number | null>(prefill && Number.isFinite(prefill.time) ? prefill.time : null);
  const [wlOpen, setWlOpen] = useState(false);
  const [earliest, setEarliest] = useState<{ date: string; startMin: number } | null | undefined>(undefined);
  const [done, setDone] = useState<{ staffName: string; endMin: number; ticket: string } | null>(null);
  const [error, setError] = useState<{ msg: string; field?: string } | null>(null);
  const [booking, startBook] = useTransition();
  const [step, setStep] = useState<Step>(prefill ? "details" : "what");
  const timesRef = useRef<HTMLDivElement>(null);

  const chosen = useMemo(() => picked.map((id) => services.find((s) => s.id === id)!).filter(Boolean), [picked, services]);
  const totalMin = chosen.reduce((n, s) => n + s.durationMin, 0);
  const totalPrice = chosen.reduce((n, s) => n + s.price, 0);
  const eligible = useMemo(() => staff.filter((m) => chosen.every((s) => !s.staffIds.length || s.staffIds.includes(m.id))), [staff, chosen]);
  const key = picked.join(",") + "|" + (staffId ?? "");
  const days = useMemo(() => Array.from({ length: DAYS }, (_, i) => addDays(today, i)), [today]);

  // availability follows the choices
  useEffect(() => {
    setOpenDays(null); setEarliest(undefined); setTimes(null);
    if (!picked.length) return;
    let live = true;
    getDays(biz.slug, picked, staffId, today, DAYS).then((d) => live && setOpenDays(new Set(d)));
    getEarliest(biz.slug, picked, staffId).then((e) => live && setEarliest(e));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setTimes(null);
    if (!picked.length || !date) return;
    let live = true;
    getDaySlots(biz.slug, picked, staffId, date).then((x) => { if (!live) return; setTimes(x); if (time != null && !x.includes(time)) setTime(null); });
    return () => { live = false; };
  }, [key, date]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (staffId && !eligible.some((m) => m.id === staffId)) setStaffId(null); }, [eligible, staffId]);
  // each step is a history entry, so the phone's back button goes to the previous step
  useEffect(() => {
    if (prefill) { history.replaceState({ ...history.state, step: "what" }, ""); history.pushState({ ...history.state, step: "details" }, ""); }
    else history.replaceState({ ...history.state, step: "what" }, "");
    const onPop = (e: PopStateEvent) => { setStep((e.state?.step as Step) ?? "what"); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { setWlOpen(false); }, [date, key]);
  const pool = staffId ? eligible.filter((m) => m.id === staffId) : eligible;
  const works = (d: string) => pool.some((m) => m.weekdays.includes(weekdayOf(d)));

  const ready = picked.length > 0 && !!date && time != null;
  const flow: Step[] = ["what", ...(eligible.length > 1 ? (["who"] as Step[]) : []), "when", "details"];
  const go = (to: Step) => { history.pushState({ ...history.state, step: to }, ""); setStep(to); window.scrollTo({ top: 0 }); };
  const back = () => history.back();
  const afterServices = () => go(eligible.length > 1 ? "who" : "when");
  const staffName = staffId ? staff.find((m) => m.id === staffId)?.name ?? "" : t.anyone;
  const dateLabel = date ? formatDate(date, locale) : "—";

  const submit = (fd: FormData) => {
    if (!ready) { go("when"); return; }
    setError(null);
    startBook(async () => {
      const r = await book({ slug: biz.slug, locale, serviceIds: picked, staffId, date: date!, startMin: time!, name: String(fd.get("name") ?? ""), phone: String(fd.get("phone") ?? ""), note: String(fd.get("note") ?? "") });
      if (r.ok) { setDone(r); window.scrollTo({ top: 0 }); }
      else {
        setError({ msg: r.error, field: r.field });
        if (r.field === "slot") { setTime(null); setTimes(await getDaySlots(biz.slug, picked, staffId, date!)); back(); }
      }
    });
  };
  const restart = () => { setPicked([]); setStaffId(null); setDate(null); setTime(null); setDone(null); setError(null); history.replaceState({ ...history.state, step: "what" }, ""); setStep("what"); window.scrollTo({ top: 0 }); };

  const ticket: TicketData = {
    biz, label: t.ticket, empty: t.ticketEmpty,
    services: chosen.map((s) => ({ name: s.name, price: s.price })),
    rows: [
      { k: t.date, v: dateLabel, big: false },
      { k: t.staffMember, v: staffName },
      { k: t.time, v: time != null ? `${hhmm(time)} – ${hhmm(done ? done.endMin : time + totalMin)}` : "—", big: true, ltr: true },
      { k: t.duration, v: `${totalMin} ${t.min}` },
    ],
    total: { k: t.totalLabel, v: `₪${totalPrice}` },
    number: done ? { k: t.turnNo, v: done.ticket } : undefined,
  };
  const brand = { ["--color-brand" as string]: biz.color, ["--color-brand-hover" as string]: `color-mix(in srgb, ${biz.color} 85%, black)`, ["--color-brand-50" as string]: `color-mix(in srgb, ${biz.color} 8%, white)`, ["--color-brand-100" as string]: `color-mix(in srgb, ${biz.color} 20%, white)` };
  const parts = [[t.morning, 0, 720], [t.noon, 720, 1020], [t.evening, 1020, 1440]] as const;

  if (done && date && time != null) {
    return (
      <div lang={locale} style={brand} className="min-h-dvh bg-[var(--color-paper)] px-4 py-10">
        <div className="mx-auto grid max-w-sm gap-6">
          <div className="grid justify-items-center gap-2 text-center">
            <h1 className="font-[family-name:var(--font-display)] text-[34px] font-bold">{t.turnBooked}</h1>
            <p className="text-mute">{t.bookedSub}</p>
          </div>
          <div className="relative">
            <Ticket d={ticket} printed />
            <span aria-hidden className="absolute end-5 -top-6 grid size-[72px] place-items-center rounded-full border-[3px] border-brand bg-white/70 text-center font-[family-name:var(--font-display)] text-[11px] font-bold leading-tight text-brand backdrop-blur-[1px] animate-[stamp_.5s_.5s_ease-out_both]">
              <span>✓<br />{t.bookedTitle.replace("!", "")}</span>
            </span>
          </div>
          <div className="grid gap-2">
            <a href={googleCalendarUrl({ title: `${chosen.map((s) => s.name).join(" + ")} · ${biz.name}`, date, startMin: time, endMin: done.endMin, location: [biz.address, biz.city].filter(Boolean).join(" ") })}
              target="_blank" rel="noreferrer" className={btnClass("primary", "lg", "h-14 rounded-2xl")}><Icon name="cal" size={18} />{t.addToCalendar}</a>
            <a href={waLink(biz.phone)} target="_blank" rel="noreferrer" className={btnClass("secondary", "lg", "h-14 rounded-2xl")}><Icon name="wa" size={18} />{t.contactBiz}</a>
            <div className="flex justify-center gap-5 pt-2 text-sm">
              {user && <Link href="/me" className="font-semibold text-brand hover:underline">{t.myAppointments}</Link>}
              <button onClick={restart} className="font-semibold text-mute hover:text-ink">{t.bookAnother}</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const unavailable = closed || services.length === 0 || staff.length === 0;
  const stepNo = flow.indexOf(step) + 1;

  return (
    <div lang={locale} style={brand} className="min-h-dvh bg-[var(--color-paper)]">
      {step === "what" ? (
        <BusinessHero biz={biz} status={status} labels={{ call: t.call, map: "Waze" }}
          corners={{ start: <LangSwitch locale={locale} align="start" />, end: <ShareButton title={biz.name} label={t.share} copied={t.linkCopied} /> }} />
      ) : (
        /* compact header while inside the steps */
        <header className="sticky top-0 z-20 border-b border-line bg-[color-mix(in_srgb,var(--color-paper)_88%,transparent)] backdrop-blur" style={{ paddingTop: "env(safe-area-inset-top)" }}>
          <div className="mx-auto flex h-16 max-w-2xl items-center gap-3 px-4">
            <button type="button" onClick={back} aria-label={t.back} className="grid size-10 place-items-center rounded-full border border-line bg-white text-ink transition hover:bg-[var(--color-surface)]"><Icon name="chevR" size={20} stroke={2.2} /></button>
            <BizAvatar biz={biz} size={34} />
            <div className="min-w-0 flex-1"><b className="block truncate text-[15px] text-ink">{biz.name}</b><span className="text-xs text-mute">{fmt(t.stepOf, { n: stepNo, total: flow.length })}</span></div>
            <LangSwitch locale={locale} />
          </div>
          <div className="mx-auto flex max-w-2xl gap-1.5 px-4 pb-3">
            {flow.map((f, i) => <span key={f} className={cx("h-1 flex-1 rounded-full transition-colors duration-300", i < stepNo ? "bg-brand" : "bg-line")} />)}
          </div>
        </header>
      )}

      {unavailable ? (
        <p className="mx-auto mt-10 max-w-md rounded-2xl bg-[var(--color-surface)] px-5 py-8 text-center text-mute">{closed ? t.bookingsClosed : t.noServicesPublic}</p>
      ) : (
        <form id="book-form" action={submit} className={cx("mx-auto grid max-w-2xl px-4 sm:px-6", step === "what" ? "pb-36 pt-8" : "pb-36 pt-7")}>
          <div key={step} className="animate-[stepIn_.35s_cubic-bezier(.2,.8,.2,1)_both]">

          {step === "what" && (
            <Section icon="tag" title={t.qWhat} aside={picked.length > 0 ? `${totalMin} ${t.min} · ₪${totalPrice}` : undefined}>
              <div className="grid gap-2.5">
                {services.map((sv) => {
                  const on = picked.includes(sv.id);
                  return (
                    <button type="button" key={sv.id} aria-pressed={on} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== sv.id) : [...p, sv.id]))}
                      className={cx("group flex items-center gap-4 rounded-2xl border px-4 py-4 text-start transition duration-200 sm:px-5",
                        on ? "border-brand bg-white shadow-[0_0_0_3px_var(--color-brand-100)]" : "border-transparent bg-[var(--color-surface)] hover:border-line-strong")}>
                      <span className="min-w-0 flex-1">
                        <b className="block text-[16px] font-semibold text-ink">{sv.name}</b>
                        <span className="mt-1 inline-flex items-center gap-1 text-xs text-mute"><Icon name="clock" size={13} />{sv.durationMin} {t.min}</span>
                      </span>
                      <b className="font-[family-name:var(--font-display)] text-lg text-ink">₪{sv.price}</b>
                      <span className={cx("grid size-8 shrink-0 place-items-center rounded-full border transition duration-200", on ? "rotate-0 border-brand bg-brand text-white" : "-rotate-90 border-line-strong bg-white text-mute group-hover:border-faint")}>
                        <Icon name={on ? "check" : "plus"} size={16} stroke={2.6} />
                      </span>
                    </button>
                  );
                })}
              </div>
            </Section>
          )}

          {step === "who" && (
            <Section icon="users" title={t.qWho}>
              <div className="grid grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-4">
                {[{ id: null as string | null, name: t.anyone, color: "sky" }, ...eligible].map((m) => {
                  const on = staffId === m.id;
                  return (
                    <button type="button" key={m.id ?? "any"} aria-pressed={on} onClick={() => { setStaffId(m.id); go("when"); }}
                      className="grid justify-items-center gap-2 text-center">
                      <span className={cx("tint-" + m.color, "grid size-[76px] place-items-center rounded-full font-[family-name:var(--font-display)] text-2xl font-bold transition",
                        on ? "ring-[3px] ring-brand ring-offset-[3px] ring-offset-[var(--color-paper)]" : "hover:scale-[1.03]")}
                        style={{ background: "var(--t-bg)", color: "var(--t-bd)" }}>
                        {m.id ? m.name.charAt(0) : <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l2.4 6.9L21 9.3l-5.3 4.3 1.9 7.1L12 16.8l-5.6 3.9 1.9-7.1L3 9.3l6.6-.4z" /></svg>}
                      </span>
                      <span className={cx("w-full truncate text-sm", on ? "font-bold text-ink" : "font-medium text-body")}>{m.name}</span>
                    </button>
                  );
                })}
              </div>
            </Section>
          )}

          {step === "when" && (
            <div className="grid gap-10">
              <Section icon="cal" title={t.qWhen} aside={date ? formatDate(date, locale, { month: "long", year: "numeric" }) : undefined}>
                <div className="grid gap-4">
                  <button type="button" disabled={!earliest} onClick={() => { if (earliest) { setDate(earliest.date); setTime(earliest.startMin); go("details"); } }}
                    className="group flex items-center gap-3 justify-self-start rounded-full bg-ink py-2 pe-4 ps-2 text-start text-white shadow-card transition hover:bg-ink/90 disabled:opacity-60">
                    <span className="grid size-8 place-items-center rounded-full bg-white/15"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg></span>
                    <span className="text-sm"><b>{t.earliest}</b><span className="text-white/75"> · {earliest === undefined ? t.searching : earliest ? <>{formatDate(earliest.date, locale, { weekday: "long", day: "numeric", month: "short" })} <span className="ltr">{hhmm(earliest.startMin)}</span></> : t.earliestNone}</span></span>
                  </button>
                  <div className="no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:-mx-1 sm:px-1">
                    {days.map((d) => {
                      const avail = openDays?.has(d) ?? false, on = date === d, full = !avail && openDays !== null && works(d);
                      return (
                        <button type="button" key={d} disabled={!avail && !full} aria-pressed={on} aria-label={formatDate(d, locale)}
                          onClick={() => { setDate(d); setTime(null); setTimeout(() => timesRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80); }}
                          className={cx("grid h-[88px] w-[62px] shrink-0 snap-start content-center justify-items-center gap-0.5 rounded-2xl border transition",
                            on ? "border-brand bg-brand text-white shadow-[0_12px_24px_-12px_var(--color-brand)]" : avail ? "border-transparent bg-[var(--color-surface)] text-ink hover:border-line-strong" : full ? "border-dashed border-line-strong bg-transparent text-mute" : "border-transparent bg-transparent text-faint",
                            openDays === null && "animate-pulse")}>
                          <span className={cx("text-[11px] font-medium", on ? "text-white/80" : "text-mute")}>{t.daysShort[weekdayOf(d)]}</span>
                          <b className="font-[family-name:var(--font-display)] text-2xl leading-none">{Number(d.slice(8))}</b>
                          {full && !on ? <span className="mt-0.5 text-[9px] font-semibold text-mute">{t.wlFullDay}</span> : <span className={cx("mt-1 size-1.5 rounded-full", on ? "bg-white" : avail ? "bg-brand" : "bg-transparent")} />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </Section>

              <div ref={timesRef} className="scroll-mt-28">
                <Section icon="clock" title={t.qTime} aside={date ? dateLabel : undefined}>
                  {error?.field === "slot" && <div className="mb-3"><Alert>{error.msg}</Alert></div>}
                  {!date ? <Placeholder>{t.pickDayFirst}</Placeholder> : times === null ? (
                    <div className="flex flex-wrap gap-2">{Array.from({ length: 10 }, (_, i) => <span key={i} className="h-11 w-[84px] animate-pulse rounded-full bg-[var(--color-paper-2)]" />)}</div>
                  ) : times.length === 0 ? (
                    <div className="grid gap-3"><Placeholder>{t.wlFull}</Placeholder>
                      {waitlist && <WaitlistBox locale={locale} slug={biz.slug} picked={picked} staffId={staffId} date={date} user={user} open />}
                    </div>
                  ) : (
                    <div className="grid gap-5">
                      {parts.map(([label, a, b]) => {
                        const list = times.filter((m) => m >= a && m < b);
                        if (!list.length) return null;
                        return (
                          <div key={label} className="grid gap-2.5">
                            <span className="text-xs font-semibold text-mute">{label}</span>
                            <div className="flex flex-wrap gap-2">
                              {list.map((m) => (
                                <button type="button" key={m} aria-pressed={time === m} onClick={() => { setTime(m); setError(null); go("details"); }}
                                  className={cx("ltr h-11 min-w-[84px] rounded-full border px-4 text-[15px] font-semibold tabular-nums transition",
                                    time === m ? "border-brand bg-brand text-white" : "border-transparent bg-[var(--color-surface)] text-ink hover:border-line-strong")}>{hhmm(m)}</button>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      {!waitlist ? null : wlOpen ? <WaitlistBox locale={locale} slug={biz.slug} picked={picked} staffId={staffId} date={date} user={user} open />
                        : <button type="button" onClick={() => setWlOpen(true)} className="justify-self-start text-sm font-semibold text-brand hover:underline">{t.wlCta}</button>}
                    </div>
                  )}
                </Section>
              </div>
            </div>
          )}

          {step === "details" && (
            <Section icon="check" title={t.qConfirm}>
              <div className="grid gap-6">
                <Ticket d={ticket} />
                <div className="grid gap-4 rounded-3xl bg-[var(--color-surface)] p-4 sm:p-5">
                  <b className="text-ink">{t.qName}</b>
                  {error && error.field !== "slot" && <Alert>{error.msg}</Alert>}
                  {user ? (
                    <p className="flex flex-wrap items-center gap-2 text-sm text-body"><Icon name="check" size={16} className="text-success" />{t.bookingAs} <b className="text-ink">{user.name}</b> <span dir="ltr" className="text-mute">{user.phone}</span></p>
                  ) : (
                    <>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Input name="name" autoComplete="name" required minLength={2} placeholder={t.fullName} aria-label={t.fullName} aria-invalid={error?.field === "name"} className="h-12 rounded-xl" />
                        <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" required placeholder="050-000-0000" aria-label={t.phoneNumber} aria-invalid={error?.field === "phone"} className="h-12 rounded-xl text-end" />
                      </div>
                      <p className="text-xs text-mute">{t.guestNote} <Link href={`/login?next=/${biz.slug}`} className="font-semibold text-brand hover:underline">{t.loginToBook}</Link></p>
                    </>
                  )}
                  <Textarea name="note" rows={2} maxLength={500} placeholder={`${t.notesLabel} (${t.optional}) · ${t.notesPh}`} aria-label={t.notesLabel} className="rounded-xl" />
                </div>
              </div>
            </Section>
          )}
          </div>
        </form>
      )}

      {step === "what" && (
        <footer className="mx-auto flex max-w-2xl flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-line px-4 pb-32 pt-6 text-xs text-faint">
          <a href="/" className="font-semibold text-mute hover:text-ink">Booki</a>
          <a href="/privacy" className="hover:text-mute">{t.privacy}</a>
          <a href="/terms" className="hover:text-mute">{t.terms}</a>
          <a href="/contact" className="hover:text-mute">{t.contactTitle}</a>
        </footer>
      )}

      {/* bottom action bar: continue after choosing services, confirm on the last step */}
      {!unavailable && (step === "what" || step === "details") && (
        <div className="fixed inset-x-0 bottom-0 z-30 p-3" style={{ paddingBottom: "max(12px, env(safe-area-inset-bottom))" }}>
          <div className={cx("mx-auto flex max-w-2xl items-center gap-3 rounded-[22px] bg-ink py-2.5 pe-2.5 ps-4 text-white shadow-[0_20px_40px_-12px_rgb(15_23_42/.5)] transition duration-300",
            step === "what" && !picked.length && "translate-y-2 opacity-95")}>
            <div className="min-w-0 flex-1">
              <b className="block truncate text-sm">{picked.length ? `${chosen.map((s) => s.name).join(" + ")}` : t.chooseServices}</b>
              <span className="block truncate text-xs text-white/65">{picked.length ? <>{totalMin} {t.min} · ₪{totalPrice}{step === "details" && date && time != null && <> · {dateLabel} · <span className="ltr">{hhmm(time)}</span></>}</> : " "}</span>
            </div>
            {step === "what" ? (
              <button type="button" onClick={afterServices} disabled={!picked.length}
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-white px-5 text-sm font-bold text-ink transition disabled:opacity-40">
                {t.continue}<Icon name="chevL" size={18} stroke={2.4} />
              </button>
            ) : (
              <button type="submit" form="book-form" disabled={booking || !ready}
                className="inline-flex h-12 shrink-0 items-center gap-2 rounded-2xl bg-white px-5 text-sm font-bold text-ink transition disabled:opacity-40">
                {booking && <Spin />}{t.bookMyTurn}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ icon, title, aside, children, innerRef }: { icon: string; title: string; aside?: string; children: ReactNode; innerRef?: React.RefObject<HTMLElement | null> }) {
  return (
    <section ref={innerRef} className="grid scroll-mt-6 gap-4">
      <div className="flex items-center gap-3">
        <span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand"><Icon name={icon} size={18} /></span>
        <h2 className="flex-1 font-[family-name:var(--font-display)] text-[22px] font-bold">{title}</h2>
        {aside && <span className="text-sm font-medium text-mute">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

function Placeholder({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-mute">{children}</p>;
}
function Spin() { return <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />; }

function WaitlistBox({ locale, slug, picked, staffId, date, user, open }: { locale: Locale; slug: string; picked: string[]; staffId: string | null; date: string; user: { name: string; phone: string } | null; open: boolean }) {
  const t = DICTS[locale];
  const [part, setPart] = useState<Part | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const labels: Record<Part, string> = { morning: t.morning, noon: t.noon, evening: t.evening };
  if (!open) return null;
  if (msg?.ok) return <p className="rounded-2xl bg-[#ecfaf1] px-4 py-4 text-sm font-medium text-success">{msg.text}</p>;
  const submit = () => start(async () => {
    if (!part) return;
    const r = await joinWaitlist({ slug, locale, serviceIds: picked, staffId, date, part, name, phone });
    setMsg(r.ok ? { ok: true, text: r.already ? t.wlAlready : fmt(t.wlDone, { part: labels[part], date: formatDate(date, locale, { weekday: "long", day: "numeric", month: "long" }) }) } : { ok: false, text: r.error });
  });
  return (
    <div className="grid gap-3 rounded-2xl border border-brand-100 bg-brand-50 p-4">
      <div><b className="flex items-center gap-2 text-ink"><Icon name="clock" size={17} className="text-brand" />{t.wlTitle}</b><p className="mt-1 text-sm text-body">{t.wlSub}</p></div>
      <span className="text-xs font-semibold text-mute">{t.wlWhen}</span>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(labels) as Part[]).map((p) => (
          <button type="button" key={p} aria-pressed={part === p} onClick={() => setPart(p)}
            className={cx("h-10 rounded-full border px-4 text-sm font-semibold transition", part === p ? "border-brand bg-brand text-white" : "border-line-strong bg-white text-ink")}>{labels[p]}</button>
        ))}
      </div>
      {!user && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t.fullName} aria-label={t.fullName} autoComplete="name" className="h-11 rounded-xl" />
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="050-000-0000" aria-label={t.phoneNumber} type="tel" inputMode="tel" dir="ltr" className="h-11 rounded-xl text-end" />
        </div>
      )}
      {msg && !msg.ok && <Alert>{msg.text}</Alert>}
      <button type="button" disabled={!part || pending} onClick={submit} className={btnClass("primary", "md", "rounded-xl")}>{pending && <Spin />}{t.wlJoin}</button>
    </div>
  );
}
