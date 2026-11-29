# Mixed-rate booking regression check

2026-11-29.

## Change

Admin direct creation and customer checkout now accept continuous court time across adjacent price windows. Each price segment is stored as its own booking item/allocation at its configured rate; one booking/payment total covers all segments. Minimum duration applies to continuous court time, not separately to each price segment. Gaps, occupied allocations, missing rates, alignment and overlap validation remain enforced.

Customer selection retains individual price segments for accurate summaries; minimum checks and landing-to-book handoff treat adjacent segments as continuous time. Checkout re-resolves rates from locked server settings/hours. Changed-total acknowledgement and idempotency remain intact.

Only active direct creation and customer checkout opt into adjacent-window resolution. Disconnected held walk-in and retired extension services retain their prior single-window behavior. No migrations required or executed.

## Evidence

- Before fix, new selection/schedule regressions failed: 8 pass, 2 fail, exit 1.
- `node --import ./test/register-loader.mjs --test test/internal-booking-selection.test.ts test/ethn-schedule.test.ts test/ethn-core.test.ts test/ethn-unified-bookings.test.ts test/ethn-checkout.test.ts test/ethn-selection.test.ts`: 42 pass, 0 fail, 0 skipped, exit 0. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/ethn-mixed-rate-tests.log`.
- Coverage includes 150/250 segment totals, admin transaction writes, customer split/whole requests, continuous minimum, landing handoff, real gaps, missing rates, alignment, overlaps and rollback when second allocation conflicts.
- `npx --no-install tsc --noEmit --incremental false`: exit 0.
- `npm run build`: exit 0. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/ethn-mixed-rate-build.log`.
- `git diff --check`: exit 0. Separate concurrent slot-button markup change in `new-booking.tsx` was not authored or reverted by this fix.

## Review follow-up

Admin full-hour cells now span half-hour price boundaries too. Grid rows retain these hours; availability requires every segment to be continuous, priced, aligned and unoccupied. Summary combines portions of the same source window before pricing, matching server segment totals. Regression covers 09:30 boundary (150/250 rates), single and multiple selected hours, real gaps, missing rates, occupied second half and incompatible 60-minute alignment. New regression failed before the fix (3 pass, 1 fail).

Final evidence after follow-up:

- Focused booking/selection tests: 36 pass, 0 fail, 0 skipped, exit 0.
- `npx --no-install tsc --noEmit --incremental false`: exit 0.
- `npm test`: 533 tests, 507 pass, 0 fail, 26 skipped, exit 0. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/ethn-mixed-rate-final-tests.log`.
- `npm run build`: exit 0. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/ethn-mixed-rate-final-build.log`.

No real database, hosted or browser acceptance run. Database writes are covered with transaction fakes, not fresh restricted-role integration evidence; skipped tests do not establish database coverage. No deployment claim.
