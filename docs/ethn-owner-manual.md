# ETHN Courts Owner Manual

**Audience:** enabled ETHN Owners  
**Timezone:** all booking dates and times use **Asia/Manila**  
**Version:** 2026-11-29

> This is a printable companion to the in-app **Owner Manual** at `/admin/manual`.
> Screenshots omit identifying details, private payment proofs, and live payment QR codes. Print from a Markdown viewer or save as PDF from its print dialog.

---

## Contents

1. Start here
2. Bookings and payments
3. Create an internal booking
4. Calendar and court blocks
5. Venue settings
6. Finance and sales
7. Open Plays and notifications
8. Activity Logs
9. Rules to remember
10. When something looks wrong

---

## 1. Start here

Use the left navigation menu to open operational pages. Only enabled Owners can use this area. Use profile controls at the bottom of the menu to change your display name or sign out.

ETHN resolves availability from the venue's configured Manila operating day, opening hours, booking interval, minimum duration, booking horizon, and current court prices. Do not promise a customer that a time is available until the booking is confirmed.

**Payment-proof rule:** payment proofs support Owner review. They do not confirm that money reached the venue account. Confirm payment outside ETHN before accepting it.

![Dashboard and pending booking review](../public/manual/dashboard.webp)

---

## 2. Bookings and payments

Bookings lets you search and filter customer and internal bookings, open their details, and review their status. Customer checkout can create a pending booking while payment proof awaits review.

### Review a pending customer booking

1. Open the booking.
2. Check customer details, courts, time blocks, rate segments, total, selected payment method, and proof.
3. Confirm outside the app that the claimed payment fully covers the locked booking total.
4. Approve the payment to confirm the booking, or reject it when proof or payment cannot be accepted.
5. Use private customer tracking only for its booking. Never share proof links or tracking capability links.

### Cancellation and deletion

Cancellation is only available for an eligible confirmed booking before its first start, with no active extension and one accepted payment equal to the booking total. Record the amount already returned outside ETHN:

- Positive returned amount: booking becomes **refunded**.
- Zero returned amount: booking becomes **cancelled**.
- ETHN does not send money.

**Delete is different.** Delete permanently removes booking, payment/refund, and linked history records. It needs an Owner reason, does not refund or notify anyone, and can change historical finance totals.

![Bookings and status filters](../public/manual/bookings.webp)

![Booking invoice and actions, with private information removed](../public/manual/booking-details.webp)

---

## 3. Create an internal booking

Use internal booking for a confirmed walk-in, phone booking, or other booking recorded by an Owner. It creates booking, court allocations, and accepted payment together without a customer hold.

1. Select one or more courts and non-overlapping time blocks for each court.
2. Each continuous block must meet configured minimum duration. Adjacent price windows are accepted when continuous; each rate segment is saved under one booking total.
3. Enter a guest name. Phone and email are optional.
4. Choose cash or an enabled payment method. Non-cash requires a verified transfer ID; duplicate IDs are blocked per method.
5. Review server-resolved total and create booking.

Occupied time, gaps, missing rates, and invalid alignment reject. Reload and select another time if another booking won the slot first.

![New booking form](../public/manual/new-booking.webp)

---

## 4. Calendar and court blocks

Calendar shows court bookings and Owner blocks. Use it to understand occupancy and create a maintenance or private block when a court must not be bookable.

Open Calendar, choose Create event, then select Closure. Choose Maintenance or Private and select one or more active courts. Use Whole day(s) to select dates or Specific hours to enter a start and end. Enter a reason before saving. If any selected court has a conflict, no blocks are created. Remove a block only when it no longer applies.

Calendar blocks reserve court time. They are not customer bookings and must not be used to represent payment or cancellation.

![Monthly court calendar](../public/manual/calendar.webp)

![Create event dialog for closures](../public/manual/create-event.webp)

---

## 5. Venue settings

### Courts

Courts controls active courts, operating hours, and price windows. Changes affect future availability and rates for new bookings. Existing booking totals remain locked.

### Timing policy

Timing policy opens Booking settings. Booking settings let you change the shortest booking, when the booking day starts, how far ahead customers can book, and the checkout hold duration. Saving sets new reservations to one-hour steps. Changing when the booking day starts can change which calendar date shows a reservation, but it does not move the reserved time or change court opening hours.

### Payment instructions

Payment instructions controls enabled payment methods and customer-facing instructions. Public QR images are versioned. Change instructions carefully: checkout snapshots method details used by each booking.

### Owner access

Owner access manages enabled Owner accounts. Keep at least one enabled Owner. First-owner setup does not reopen when an Owner is disabled.

![Court setup and weekly price windows](../public/manual/courts.webp)

![Edit booking settings](../public/manual/timing-policy.webp)

![Payment Setup with live QR codes removed](../public/manual/payment-instructions.webp)

![Owner access controls](../public/manual/owner-access.webp)

---

## 6. Finance and sales

Finance has two views:

- **Approval-date booking revenue:** uses Manila approval date of original accepted payment.
- **Receipt-date cash reporting:** uses actual receipt time when available and includes applicable payments, sales, expenses, and external refunds.

Net profit is booking revenue less expenses. It is an operational summary, not full accounting profit. Cancellations and refunds can change historical figures.

Add, edit, or delete expenses and sales only after checking entered date, amount, and revision. If a stale-write warning appears, reload before retrying. The Owner-only Finance XLSX includes customer names. Share it only with authorized recipients. The workbook excludes customer contact details, private proofs, tracking capabilities, and external transfer references.

![Finance overview and XLSX export](../public/manual/finance.webp)

![Sales records](../public/manual/sales.webp)

![Expense records](../public/manual/expenses.webp)

---

## 7. Open Plays and notifications

Open Plays are informational listings, not seat enrollment or in-app event payments. Venue sessions reserve court time through linked blocks. Customer listings become public only when booking is eligible and confirmed, unless an Owner hides them.

Notifications is the inbox for payment proofs and booking changes. Open item to inspect details, mark it read when finished, and archive when it no longer needs attention. Archived notifications can be restored.

Reclub meet links are optional. If supplied, they must be direct HTTPS Reclub meet links. Venue Host is Owner-only and never published publicly.

![Open Plays sessions](../public/manual/open-plays.webp)

![Notifications inbox](../public/manual/notifications.webp)

---

## 8. Activity Logs

Activity Logs is an Owner-only, newest-first Manila timeline of approved human-readable actions. Use Who, What, and When filters to locate a change.

Current names and resource labels are enrichment, not historical identity snapshots. Old or deleted context can show a fallback label. Logs do not expose private proofs, tracking capabilities, or every internal field. Use them to understand an action, then open related booking or setting for more context.

![Activity Logs timeline](../public/manual/activity-logs.webp)

---

## 9. Rules to remember

- All scheduling uses Asia/Manila and server-resolved availability.
- Do not rely on screenshot alone to verify payment; acceptance is Owner attestation of full payment.
- Never share private payment proofs, tracking links, customer contact details, or external transfer references.
- Do not use retired extension or held walk-in workflows. Use direct internal booking.
- Cancellation records money already returned outside ETHN. Delete is destructive and does neither refund nor notification.
- Open Plays do not take seats or payments inside ETHN.

---

## 10. When something looks wrong

- **Time unavailable:** refresh before retrying. Another booking, block, missing rate, or schedule rule may apply.
- **Payment action fails:** retain booking details and reload before retrying. Do not create duplicate internal booking.
- **Finance edit is stale:** reload record and review latest values before saving again.
- **Owner cannot enter area:** check membership is enabled and another enabled Owner remains.
- **Suspected data loss or incorrect destructive action:** stop making changes and contact system operator with booking or activity details.
