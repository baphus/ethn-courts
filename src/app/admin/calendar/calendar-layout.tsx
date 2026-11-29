"use client";

import { useEffect, useRef, useState } from "react";
import { formatScheduleRange } from "@/lib/booking/schedule-label";
import { DateField } from "@/components/ui/date-field";
import { EmptyIcon } from "@/components/ui/empty-icon";
import { bookingStatusStyle } from "@/components/booking/booking-status";
import { LoadingRows } from "@/components/admin/loading-slots";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/admin/dashboard/section-card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { CourtTimeline } from "@/components/admin/court-timeline";
import BookingDetail from "../bookings/booking-detail";
import { dayEvents, isBookingEvent, loadDates, monthGridDates, rangeDates, stepPeriod, uniqueScheduleDays, visibleCalendar, type Calendar, type Interval, type View } from "./calendar-range";

const dateLabel = (date: string, options: Intl.DateTimeFormatOptions = { weekday: "long", month: "long", day: "numeric", year: "numeric" }) => new Intl.DateTimeFormat("en-PH", { ...options, timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
const money = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });
const words = (value: string) => value.replaceAll("_", " ");
const openPlayLabel = (item: Interval) => item.openPlay && <span className="ml-1 rounded-full bg-lime-300 px-1.5 py-0.5 text-[10px] font-semibold text-lime-950">Open Play{item.openPlay.hidden ? " · Hidden" : ""}</span>;

function EmptyCalendar({ message }: { message: string }) {
  return <p className="p-5 text-center text-sm text-muted-foreground"><EmptyIcon />{message}</p>;
}

export default function CalendarLayout({ date, today, revision, selectedDay, busy, onDate, onToday, onRefresh, onRelease }: { date: string; today: string; revision: number; selectedDay: Calendar | null; busy: boolean; onDate: (date: string) => void; onToday: () => void; onRefresh: () => void; onRelease: (id: string, court: string, interval: Interval) => void }) {
  const [view, setView] = useState<View>("weekly");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer); }, []);
  const [days, setDays] = useState<Record<string, Calendar | null>>({});
  const [loading, setLoading] = useState(true);
  const [loadedKey, setLoadedKey] = useState("");
  const [showSchedule, setShowSchedule] = useState(true);
  const [booking, setBooking] = useState<string | null>(null);
  const bookingOrigin = useRef<HTMLElement | null>(null);
  const periodControls = useRef<HTMLDivElement>(null);
  const blockActions = useRef<HTMLDetailsElement>(null);
  const initialDay = useRef(selectedDay);
  const selectedDayRef = useRef<Calendar | null>(null);
  useEffect(() => {
    selectedDayRef.current = selectedDay;
    if (selectedDay) setDays(previous => ({ ...previous, [selectedDay.date]: selectedDay }));
  }, [selectedDay]);
  const dates = rangeDates(date, view);
  const key = dates.join(",");
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setDays({});
    // Only initial mount can reuse a seed; navigation and refresh read fresh days.
    const seed = initialDay.current ?? undefined;
    initialDay.current = null;
    selectedDayRef.current = null;
    void loadDates(key.split(","), controller.signal, async (day, signal) => {
      const response = await fetch(`/api/ethn/admin/calendar?date=${encodeURIComponent(day)}`, { cache: "no-store", signal });
      if (!response.ok) throw new Error("Calendar unavailable");
      return response.json() as Promise<Calendar>;
    }, seed).then(result => { if (!controller.signal.aborted) {
      const latest = selectedDayRef.current;
      if (latest && Object.hasOwn(result, latest.date)) result[latest.date] = latest;
      setDays(result); setLoadedKey(`${key}:${revision}`); setLoading(false);
    } });
    return () => controller.abort();
  }, [key, revision]);

  function openBooking(id: string, origin?: HTMLElement) {
    if (booking === id) return;
    bookingOrigin.current = origin ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    setBooking(id);
  }
  function openDay(day: string) {
    periodControls.current?.focus();
    setView("daily");
    onDate(day);
  }
  const ready = !loading && loadedKey === `${key}:${revision}`;
  const selected = days[date];
  const daily = ready && view === "daily" && selected ? selected : null;
  const dailyHasAllocations = daily?.courts.some(court => court.intervals.length > 0);
  const month = view === "monthly";
  const scheduleDays = ready && month && showSchedule ? uniqueScheduleDays(dates, days) : {};
  const schedule = dates.flatMap(day => {
    const data = scheduleDays[day];
    const events = data ? dayEvents(data) : [];
    return events.length ? [{ day, events }] : [];
  });
  const label = month ? dateLabel(date, { month: "long", year: "numeric" }) : view === "daily" ? dateLabel(date) : `${dateLabel(dates[0], { month: "short", day: "numeric" })} – ${dateLabel(dates[6], { month: "short", day: "numeric", year: "numeric" })}`;
  const eventCard = (day: string, { court, item }: ReturnType<typeof dayEvents>[number]) => {
    const bookingEvent = isBookingEvent(item);
    const style = `block w-full rounded-md border px-2 py-2 text-left text-xs ${bookingEvent ? bookingStatusStyle(item.state).className : "border-border bg-muted/40 text-foreground"}`;
    const content = <>
      <span className="block font-semibold">{court.name}</span>
      <span className="block tabular-nums">{formatScheduleRange(item.startsAt, item.endsAt, day)}</span>
      <span className="block capitalize">{bookingEvent ? words(item.state) : item.kind === "open_play" ? "Open Play" : words(item.kind)}</span>
      {bookingEvent && item.bookingTotal !== undefined && <span className="block tabular-nums">Booking total: {money.format(Number(item.bookingTotal))}</span>}
      {bookingEvent && openPlayLabel(item)}
      {!bookingEvent && item.reason && <span className="block break-words">{item.reason}</span>}
    </>;
    return bookingEvent ? <button type="button" aria-haspopup="dialog" onClick={event => openBooking(item.bookingId!, event.currentTarget)} className={`${style} hover:brightness-95 focus-visible:outline-2 focus-visible:outline-primary`}>{content}</button> : <div className={style}>{content}</div>;
  };
  const dateBadge = (day: string) => <span className={`inline-flex size-7 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${day === today ? "bg-primary text-primary-foreground" : ""}`}>{Number(day.slice(8))}</span>;

  return <>
    <div className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div ref={periodControls} tabIndex={-1} aria-label={`Calendar period: ${label}`} role="group" className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => onDate(stepPeriod(date, view, -1))} aria-label="Previous period">‹</Button>
          <DateField aria-label={`Choose operating date, ${label}`} triggerLabel={label} value={date} disabled={busy} required onValueChange={onDate} />
          <Button variant="outline" size="sm" disabled={busy} onClick={() => onDate(stepPeriod(date, view, 1))} aria-label="Next period">›</Button>
          <Button variant="outline" size="sm" disabled={busy} onClick={onToday}>Today</Button>
        </div>
        <Segmented label="Calendar view" value={view} onChange={setView} options={(["monthly", "weekly", "daily"] as const).map(mode => ({ value: mode, label: mode }))} />
      </div>
      {!ready ? <LoadingRows label="Loading calendar" rows={6} /> : <>
        {dates.some(day => days[day] === null) && <p role="alert" className="border-b bg-destructive/5 p-4 text-sm">Some dates could not be loaded. Their events are unknown. Reload this page to try again.</p>}
        {view === "daily" ? <div className="p-4">{daily ? <>
          {!dailyHasAllocations && <EmptyCalendar message="Nothing scheduled for this day." />}
          <CourtTimeline day={visibleCalendar(daily)} now={now} onBooking={openBooking} onBlock={() => {
            const details = blockActions.current;
            if (details) { details.open = true; details.querySelector("summary")?.focus(); }
          }} />
          {dailyHasAllocations && <details ref={blockActions} className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold">All allocations and block actions</summary>
            <p className="mt-3 text-xs text-muted-foreground">Operating window: {formatScheduleRange(daily.window.startsAt, daily.window.endsAt, date)}</p>
            <div className="mt-3 space-y-4">{daily.courts.filter(court => court.intervals.length).map(court => <section key={court.id} className="rounded-lg border p-3">
              <h3 className="font-semibold">{court.name} <span className="text-xs font-normal text-muted-foreground">· {court.active ? "Active" : "Inactive"}</span></h3>
              <ul className="mt-2 divide-y">{court.intervals.map(item => <li key={item.id} className="space-y-1 py-3 text-sm">
                <p className="font-medium">{formatScheduleRange(item.startsAt, item.endsAt, date)}</p>
                <p className="capitalize">{item.state === "held" ? "Unavailable" : <>{words(item.kind)} · {words(item.state)}{item.guestName ? ` · ${item.guestName}` : ""}{openPlayLabel(item)}</>}</p>
                {item.state !== "held" && item.reason && <p className="break-words text-muted-foreground">{item.reason}</p>}
                {isBookingEvent(item) && <Button size="sm" variant="outline" onClick={event => openBooking(item.bookingId!, event.currentTarget)}>View booking</Button>}
                {item.blockId && (item.kind === "maintenance" || item.kind === "private") && <Button size="sm" variant="outline" disabled={busy} onClick={() => onRelease(item.blockId!, court.name, item)}>Release block</Button>}
              </li>)}</ul>
            </section>)}</div>
          </details>}
        </> : <p role="alert">Calendar unavailable for this date.</p>}</div> : month ? <>
          <div className="grid grid-cols-7 border-b bg-muted/30">{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map(day => <div key={day} className="py-2 text-center text-xs font-semibold text-muted-foreground"><span className="sm:hidden">{day.slice(0, 1)}</span><span className="hidden sm:inline">{day}</span></div>)}</div>
          <div className="grid grid-cols-7">{monthGridDates(dates).map(day => {
            const inMonth = day.slice(0, 7) === date.slice(0, 7);
            const data = days[day];
            const events = inMonth && data ? dayEvents(data) : [];
            const bookings = events.filter(({ item }) => isBookingEvent(item));
            const count = new Set(bookings.map(({ item }) => item.bookingId)).size;
            const blocks = events.length > bookings.length;
            return <button key={day} type="button" onClick={() => openDay(day)} aria-current={day === today ? "date" : undefined} className={`flex min-h-20 min-w-0 flex-col items-start gap-0.5 border-b border-r p-1 text-left hover:bg-muted/50 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:p-2 ${inMonth ? "" : "bg-muted/25 text-muted-foreground"}`}>
              <span className="sr-only">Open Daily for {dateLabel(day)}.</span><span aria-hidden="true">{dateBadge(day)}</span>
              {inMonth && !data && <span className="block text-xs font-semibold text-destructive"><span aria-hidden="true" className="sm:hidden">!</span><span className="sr-only sm:not-sr-only">Not loaded</span></span>}
              {count > 0 && <span className={`block w-fit max-w-full rounded border px-1 text-xs ${bookings.some(({ item }) => item.state === "pending") ? bookingStatusStyle("pending").className : "border-border bg-muted"}`}>{count}<span className="sr-only sm:not-sr-only"> booking{count === 1 ? "" : "s"}</span></span>}
              {blocks && <span className="block text-xs text-muted-foreground"><span aria-hidden="true" className="sm:hidden">•</span><span className="sr-only sm:not-sr-only">Court event</span></span>}
            </button>;
          })}</div>
        </> : <div className="sm:grid sm:grid-cols-7">
          {dates.map(day => {
            const data = days[day];
            return <section key={day} className="relative min-w-0 border-b sm:min-h-32 sm:border-r">
              <button type="button" onClick={() => openDay(day)} aria-label={`Open Daily for ${dateLabel(day)}`} aria-current={day === today ? "date" : undefined} className="absolute inset-0 flex w-full items-start justify-start gap-2 p-2 hover:bg-muted/50 focus-visible:z-10 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:justify-center">
                <span className="self-start pt-1 text-xs font-semibold text-muted-foreground">{dateLabel(day, { weekday: "short" })}</span>{dateBadge(day)}
              </button>
              <div className="pointer-events-none relative space-y-2 px-2 pb-2 pt-11">
                {!data && <p className="text-xs text-destructive">Not loaded</p>}
                {data && dayEvents(data).map(entry => <div key={`${entry.court.id}:${entry.item.id}`} className="pointer-events-auto">{eventCard(day, entry)}</div>)}
              </div>
            </section>;
          })}
        </div>}
      </>}
    </div>
    {month && <section className="overflow-hidden rounded-xl border bg-card shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
        <div><h2 className="font-semibold">Monthly schedule</h2><p className="text-sm text-muted-foreground">{label} · Bookings and court events</p></div>
        <Button type="button" variant="outline" size="sm" aria-expanded={showSchedule} aria-controls="monthly-schedule" onClick={() => setShowSchedule(value => !value)}>{showSchedule ? "Hide schedule" : "Show schedule"}</Button>
      </div>
      <div id="monthly-schedule" hidden={!showSchedule}>
        {showSchedule && (!ready ? <LoadingRows label="Loading monthly schedule" rows={3} /> : schedule.length ? <div className="divide-y">{schedule.map(({ day, events }) => <section key={day} className="p-4">
          <h3 className="mb-2 text-sm font-semibold">{dateLabel(day, { weekday: "short", month: "short", day: "numeric" })}</h3>
          <ol role="list" className="space-y-2">{events.map(entry => <li key={`${entry.court.id}:${entry.item.id}`}>{eventCard(day, entry)}</li>)}</ol>
        </section>)}</div> : <EmptyCalendar message={dates.some(day => !days[day]) ? "No events found on loaded dates." : "No bookings or court events this month."} />)}
      </div>
    </section>}
    <Dialog open={booking !== null} onOpenChange={open => { if (!open) setBooking(null); }}><DialogContent className="grid h-[min(90dvh,52rem)] max-h-[calc(100dvh-2rem)] grid-rows-[auto_auto_minmax(0,1fr)] gap-2 overflow-hidden sm:max-w-3xl" finalFocus={bookingOrigin}><DialogTitle>Booking details</DialogTitle><DialogDescription>Review reservation and payment information.</DialogDescription>{booking && <BookingDetail key={booking} id={booking} onSaved={onRefresh} />}</DialogContent></Dialog>
  </>;
}
