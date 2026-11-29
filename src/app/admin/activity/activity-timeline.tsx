import Link from "next/link.js";
import { CalendarDays, CircleCheck, Settings2, UserRound, Wallet } from "lucide-react";
import { activityDay, type ActivityRow } from "@/lib/admin/activity-events";

const clock = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" });
const exact = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "full", timeStyle: "long" });
const icons = { bookings: CircleCheck, finance: Wallet, venue: Settings2, access: UserRound, calendar: CalendarDays };
export function ActivityTimeline({ rows }: { rows: ActivityRow[] }) {
  const groups = new Map<string, ActivityRow[]>();
  for (const row of rows) {
    const day = activityDay(row.occurredAt);
    const events = groups.get(day) ?? [];
    events.push(row); groups.set(day, events);
  }
  return <>{[...groups].map(([day, events]) => <section key={day} className="mt-5">
    <h3 className="mb-4 text-sm font-semibold">{day}</h3>
    <ol role="list" className="list-none">{events.map(row => {
      const Icon = row.category ? icons[row.category] : CalendarDays;
      return <li key={row.id} className="relative pb-6 pl-11 before:absolute before:top-9 before:bottom-1 before:left-3.5 before:w-px before:bg-border last:before:hidden">
        <span aria-hidden="true" className="absolute top-0 left-0 grid size-7 place-items-center rounded-full border bg-muted text-muted-foreground"><Icon className="size-3.5" /></span>
        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
          <p className="min-w-0 break-words"><span className="font-semibold">{row.actorName}</span> {row.label.charAt(0).toLowerCase() + row.label.slice(1)}.</p>
          <time dateTime={row.occurredAt} className="shrink-0 text-xs text-muted-foreground tabular-nums">{clock.format(new Date(row.occurredAt))}</time>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{row.actorLabel}{row.context && ` · ${row.context}`}</p>
        <div className="mt-1 flex flex-wrap items-start gap-x-4 gap-y-1">
          {row.bookingId && <Link className="py-1 text-xs underline underline-offset-4" aria-label={`View booking related to ${row.summary}`} href={`/admin/bookings/${row.bookingId}`}>View booking</Link>}
          <details className="min-w-0 flex-1 text-xs"><summary className="w-fit cursor-pointer py-1 text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring">Activity details</summary>
            <dl className="mt-2 space-y-2 rounded-md bg-muted/60 p-3">
              <div><dt className="text-muted-foreground">Recorded at</dt><dd>{exact.format(new Date(row.occurredAt))}</dd></div>
              {row.facts.map((fact, index) => <div key={`${fact.label}-${index}`}><dt className="text-muted-foreground">{fact.label}</dt><dd className="break-words">{fact.value}</dd></div>)}
              {row.facts.length === 0 && <div><dt className="text-muted-foreground">Changes</dt><dd>Detailed changes not recorded.</dd></div>}
            </dl>
          </details>
        </div>
      </li>;
    })}</ol>
  </section>)}</>;
}
