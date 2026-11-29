# Mixed-rate display checkpoint

User approved scope after source review: admin/customer selection and review, shared saved invoices/receipts/tracking, booking emails and Owner inbox details. Reuse existing correct segment displays; no payment/pricing-rule changes. Concurrent separated-admin-block changes were preserved after user confirmed other edits paused.

- Admin summaries now receive per-window time/duration/rate/subtotal items rather than collapsing mixed rates into one court line with no rate. Summary tests assert half-hour 150/250 boundary produces 75/125 subtotals.
- Shared ETHN invoice explicitly labels duration and subtotal, covering admin details, customer checkout, receipt and private tracking consumers.
- Customer selected-period text in desktop/mobile summaries includes minutes and subtotal alongside rate; customer invoice already used individual segments.
- Booking email rendering already contains saved segment times, minutes, rates, subtotals and total. Added mixed-rate checks for customer submission, approval and Owner notice; no mail rendering change needed.
- Owner inbox already renders separate saved slot rows with time, duration, rate and line amount; left unchanged.
- Legacy booking invoice and held walk-in UI, pricing settings, calendar, compact lists and finance were left unchanged.

Verification:

- `node --import ./test/register-loader.mjs --test test/internal-booking-selection.test.ts test/booking-invoice.test.tsx test/ethn-decision-mail.test.ts`: 10 pass, 0 fail, exit 0.
- `npm test`: 536 tests, 510 pass, 0 fail, 26 skips, exit 0. Log `C:/Users/JKsars/AppData/Local/Temp/opencode/ethn-rate-display-tests.log`.
- `npx --no-install tsc --noEmit --incremental false`: exit 0.
- `npm run build`: exit 0 on retry; initial run encountered another build lock, not a compilation failure. Log `C:/Users/JKsars/AppData/Local/Temp/opencode/ethn-rate-display-build.log`.
- `git diff --check`: exit 0.

No browser, real database, hosted mail delivery or deployment verification. No migrations executed.
