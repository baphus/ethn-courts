import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import PageHeader from "@/components/admin/page-header";
import ManualContents from "./manual-contents";

export const dynamic = "force-dynamic";

const chapters = [
  { id: "start", title: "Start here" },
  { id: "bookings", title: "Bookings and payments" },
  { id: "direct-booking", title: "Create an internal booking" },
  { id: "calendar", title: "Calendar and court blocks" },
  { id: "settings", title: "Venue settings" },
  { id: "finance", title: "Finance and sales" },
  { id: "open-plays", title: "Open Plays and notifications" },
  { id: "history", title: "Activity Logs" },
  { id: "rules", title: "Rules to remember" },
  { id: "help", title: "When something looks wrong" },
] as const;

function Screenshot({ name, caption, width, height }: { name: string; caption: string; width: number; height: number }) {
  return (
    <figure className="my-5 w-fit max-w-full overflow-hidden rounded-lg border print:break-inside-avoid">
      <Image src={`/manual/${name}.webp`} alt={caption} width={width} height={height} sizes="(min-width: 1024px) 740px, 100vw" className="h-auto max-w-full" />
      <figcaption className="border-t bg-background px-3 py-2 text-xs text-muted-foreground">{caption}</figcaption>
    </figure>
  );
}

function Chapter({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-6 border-t pt-7 first:border-t-0 first:pt-0">
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 max-w-3xl space-y-3 text-sm leading-6 text-muted-foreground">{children}</div>
    </section>
  );
}

function Steps({ children }: { children: React.ReactNode }) {
  return <ol className="list-decimal space-y-2 pl-5 marker:font-medium marker:text-foreground">{children}</ol>;
}

function Tip({ children }: { children: React.ReactNode }) {
  return <div className="rounded-lg border bg-muted/30 px-4 py-3 text-sm leading-6 text-foreground">{children}</div>;
}

export default function AdminManualPage() {
  return (
    <div className="mx-auto w-full max-w-5xl space-y-7">
      <PageHeader title="Owner Manual" description="How to run ETHN Courts from the Owner area. All booking dates and times use Asia/Manila." />

      <div className="grid gap-8 lg:grid-cols-[210px_minmax(0,1fr)]">
        <ManualContents chapters={chapters} />

        <article className="min-w-0 space-y-8 rounded-lg border bg-card p-5 sm:p-8">
          <Chapter id="start" title="Start here">
            <p>Use the left menu to move between operational pages. Only enabled Owners can use this area. Use the profile controls at the bottom of the menu to change your display name or sign out.</p>
            <p>The system uses the venue&apos;s configured Manila operating day, opening hours, booking interval, minimum duration, booking horizon, and current court prices. Do not promise a customer that time is available until the booking is confirmed.</p>
            <Tip>Payment proofs support Owner review. They do not verify that money reached the venue account. Confirm payment outside the app before accepting it.</Tip>
            <Screenshot name="dashboard" caption="Dashboard and pending booking review" width={1560} height={930} />
          </Chapter>

          <Chapter id="bookings" title="Bookings and payments">
            <p>Bookings lets you search and filter customer and internal bookings, open their details, and review their current status. Customer checkout can create a pending booking while payment proof awaits review.</p>
            <Steps>
              <li>Open a pending booking and check the customer details, courts, time blocks, rate segments, total, selected payment method, and proof.</li>
              <li>Confirm outside the app that the claimed payment fully covers the locked booking total.</li>
              <li>Approve the payment to confirm the booking, or reject it when the proof or payment cannot be accepted.</li>
              <li>Use the private customer tracking view only for the booking it belongs to. Do not share proof links or tracking capability links.</li>
            </Steps>
            <p>Cancellation is available only for an eligible confirmed booking before its first start, with no active extension and one accepted payment equal to the booking total. Record the amount already returned outside ETHN. A positive amount marks it refunded; zero marks it cancelled. ETHN does not send money.</p>
            <Tip>Delete is different from cancellation. Delete permanently removes booking, payment/refund, and linked history records, needs a reason, does not refund or notify anyone, and can change historical finance totals.</Tip>
            <Screenshot name="bookings" caption="Bookings and status filters" width={1560} height={950} />
            <Screenshot name="booking-details" caption="Booking invoice and actions, with private information removed" width={869} height={900} />
          </Chapter>

          <Chapter id="direct-booking" title="Create an internal booking">
            <p>Use the internal booking flow for a confirmed walk-in, phone booking, or other booking recorded by an Owner. It creates the booking, court allocations, and accepted payment together without a customer hold.</p>
            <Steps>
              <li>Select one or more courts and one or more non-overlapping time blocks per court.</li>
              <li>Each continuous block must meet the configured minimum duration. Adjacent price windows are allowed when continuous; each rate segment is saved under one booking total.</li>
              <li>Enter a guest name. Phone and email are optional.</li>
              <li>Choose cash or an enabled payment method. For non-cash, enter a verified transfer ID; duplicate IDs are blocked per method.</li>
              <li>Review the server-resolved total and create the booking.</li>
            </Steps>
            <Tip>Occupied time, gaps, missing rates, and invalid alignment still reject. Reload and choose a different time if another booking won the slot first.</Tip>
            <Screenshot name="new-booking" caption="New booking form" width={1560} height={950} />
          </Chapter>

          <Chapter id="calendar" title="Calendar and court blocks">
            <p>Calendar shows court bookings and Owner blocks. Use it to understand occupancy and create a maintenance or private block when a court must not be bookable.</p>
            <p>Open Calendar, choose Create event, then select Closure. Choose Maintenance or Private and select one or more active courts. Use Whole day(s) to select dates or Specific hours to enter a start and end. Enter a reason before saving. If any selected court has a conflict, no blocks are created. Remove a block only when it no longer applies.</p>
            <Tip>Calendar blocks reserve court time. They are not customer bookings and should not be used to represent a payment or a cancellation.</Tip>
            <Screenshot name="calendar" caption="Monthly court calendar" width={1560} height={940} />
            <Screenshot name="create-event" caption="Create event dialog for closures" width={720} height={900} />
          </Chapter>

          <Chapter id="settings" title="Venue settings">
            <p><strong className="text-foreground">Courts</strong> controls active courts, their operating hours, and price windows. Changes affect future availability and the rate resolved for new bookings; existing booking totals remain locked.</p>
            <p><strong className="text-foreground">Timing policy</strong> opens Booking settings. Booking settings let you change the shortest booking, when the booking day starts, how far ahead customers can book, and the checkout hold duration. Saving sets new reservations to one-hour steps. Changing when the booking day starts can change which calendar date shows a reservation, but it does not move the reserved time or change court opening hours.</p>
            <p><strong className="text-foreground">Payment instructions</strong> controls enabled payment methods and customer-facing instructions. Public QR images are versioned. Change instructions carefully; checkout snapshots the method details used by each booking.</p>
            <p><strong className="text-foreground">Owner access</strong> manages enabled Owner accounts. Keep at least one enabled Owner. Setup does not reopen when an Owner is disabled.</p>
            <Screenshot name="courts" caption="Court setup and weekly price windows" width={1560} height={950} />
            <Screenshot name="timing-policy" caption="Edit booking settings" width={640} height={732} />
            <Screenshot name="payment-instructions" caption="Payment Setup with live QR codes removed" width={1560} height={595} />
            <Screenshot name="owner-access" caption="Owner access controls" width={1560} height={407} />
          </Chapter>

          <Chapter id="finance" title="Finance and sales">
            <p>Finance has two different views. Approval-date booking revenue uses the original accepted payment&apos;s Manila approval date. Receipt-date cash reporting uses actual receipt time when available and includes applicable payments, sales, expenses, and external refunds.</p>
            <p>Net profit is booking revenue less expenses. It is an operational summary, not full accounting profit. Cancellations and refunds can change historical figures.</p>
            <p>Add, edit, or delete expenses and sales only after checking the entered date, amount, and revision. Reload after a stale-write warning before trying again. The Owner-only Finance XLSX includes customer names. Share it only with authorized recipients. The workbook excludes customer contact details, private proofs, tracking capabilities, and external transfer references.</p>
            <Screenshot name="finance" caption="Finance overview and XLSX export" width={1560} height={950} />
            <Screenshot name="sales" caption="Sales records" width={1560} height={566} />
            <Screenshot name="expenses" caption="Expense records" width={1560} height={566} />
          </Chapter>

          <Chapter id="open-plays" title="Open Plays and notifications">
            <p>Open Plays are informational listings, not seat enrollment or in-app event payments. A venue session reserves court time through linked blocks. Customer listings become public only when their booking is eligible and confirmed, unless an Owner hides them.</p>
            <p>Use Notifications to review new payment proofs and booking changes. Open an item to inspect its booking details, mark it read when finished, and archive it when it no longer needs inbox attention. Archived notifications can be restored.</p>
            <Tip>Reclub meet links are optional. When supplied, they must be direct HTTPS Reclub meet links. Venue Host is Owner-only and is never published publicly.</Tip>
            <Screenshot name="open-plays" caption="Open Plays sessions" width={1560} height={365} />
            <Screenshot name="notifications" caption="Notifications inbox" width={1560} height={960} />
          </Chapter>

          <Chapter id="history" title="Activity Logs">
            <p>Activity Logs is an Owner-only, newest-first Manila timeline of approved human-readable actions. Use Who, What, and When filters to locate a change. Current names and resource labels are enrichment, not historical identity snapshots; old or deleted context may show a fallback label.</p>
            <p>Logs are not raw audit JSON and do not expose private proofs, tracking capabilities, or every internal field. Use them to understand an operational action, then open the relevant booking or setting when more context is needed.</p>
            <Screenshot name="activity-logs" caption="Activity Logs timeline" width={1560} height={950} />
          </Chapter>

          <Chapter id="rules" title="Rules to remember">
            <ul className="list-disc space-y-2 pl-5">
              <li>All scheduling uses Asia/Manila and server-resolved availability.</li>
              <li>Do not rely on a screenshot alone to verify payment; acceptance is an Owner attestation of full payment.</li>
              <li>Never share private payment proofs, tracking links, customer contact details, or external transfer references.</li>
              <li>Do not use retired extension or held walk-in workflows. Use direct internal booking instead.</li>
              <li>Cancellation records money already returned outside ETHN. Delete is destructive and does neither a refund nor a notification.</li>
              <li>Open Plays do not take seats or payments inside ETHN.</li>
            </ul>
          </Chapter>

          <Chapter id="help" title="When something looks wrong">
            <ul className="list-disc space-y-2 pl-5">
              <li>If time is unavailable, refresh before retrying. Another booking, block, missing rate, or schedule rule may apply.</li>
              <li>If a payment action cannot be completed, keep the booking details and reload before retrying. Do not create a duplicate direct booking.</li>
              <li>If a finance edit reports a stale version, reload the record and review the latest values before saving again.</li>
              <li>If an Owner cannot enter the area, check that their membership is enabled and that another enabled Owner remains.</li>
              <li>For suspected data loss or an incorrect destructive action, stop making changes and contact the system operator with the booking or activity details.</li>
            </ul>
            <p className="flex flex-wrap items-center gap-1.5 pt-2">Return to the <Link className="font-medium text-foreground underline underline-offset-4" href="/admin">Dashboard</Link><ArrowUpRight aria-hidden="true" className="size-3.5" /></p>
          </Chapter>
        </article>
      </div>
    </div>
  );
}
