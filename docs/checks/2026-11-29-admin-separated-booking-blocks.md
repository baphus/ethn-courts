# Admin separated booking blocks

2026-11-29.

## Contract

Owner direct creation accepts separated whole-hour blocks on the same operating date, on one or more courts. Each continuous block must meet the configured minimum duration. One booking and one full accepted payment cover the combined total; unselected gaps are not allocated. Any selected allocation conflict rolls back the entire creation.

The selector permits adding non-adjacent hours and removing middle hours. Summary splits selected hours into continuous blocks, preserving per-block availability, rate segmentation and duration validation. The API accepts repeated court IDs with non-overlapping ranges; duplicate/overlapping ranges and partial-hour boundaries remain invalid. Existing schedule resolution, authorization, locked pricing, idempotency and payment-reference protections remain in place. No migration required or executed.

## Evidence

- `node --import ./test/register-loader.mjs --test test/internal-booking-selection.test.ts test/ethn-unified-bookings.test.ts test/ethn-schedule.test.ts test/ethn-core.test.ts test/booking-invoice.test.tsx`: exit 0; 27 passed, 0 failed, 0 skipped. Covers separated selection, middle removal, occupied gaps, per-block minimum, mixed rates, normalized API ranges, overlap rejection, one payment and rollback on a later allocation conflict.
- `npx.cmd --no-install tsc --noEmit --incremental false`: exit 0.
- `npm run build`: exit 0.
- `git diff --check`: exit 0.

Concurrent invoice/customer-booking/mail-test edits were present during verification and preserved; this change does not own them. No full-suite, browser, real-database or hosted acceptance run. Transaction tests use fakes; they do not establish restricted-role database integration. No deployment claim.
