# Repository audit follow-up

## Approved scope

Implement seven audit follow-ups. User approved Proxy, booking-search, password-reset route, mail backstop, Open Play create/edit, and restricted-role booking service test seams. User chose unchanged daily scheduling with improved bounded draining, continuous venue events across adjacent operating windows, and isolated disposable local database verification. No hosted changes or browser access authorized or performed.

## Changes

- Login remains reachable with valid token claims; current-user rejection in admin no longer loops through a claims-only login redirect.
- Booking search approval eligibility now requires first start strictly after statement time, matching payment decision deadline.
- Password-reset audit writes through restricted ETHN SQL, not legacy service-role client/table. Audit failure remains best effort with sanitized warning.
- Mail backstop selects up to 25 due bookings in groups of five concurrent drains, retaining worker claims/retry policy. Each group settles before an infrastructure error returns. Daily scheduling remains unchanged; large backlogs and slow SMTP remain operational limits, not solved delivery guarantees.
- Venue Open Plays create/edit accepts continuous adjacent operating windows, including unset rates, but rejects real gaps. Occupancy/horizon checks unchanged.
- Corrected operations, contact, and mail migration instructions to active SQL-first chain.
- Extended current-chain integration test for ended pending approval eligibility, mixed-rate segment values, concurrent conflicting checkouts, rollback on later conflicting allocation, direct mixed-rate creation, and Open Play create/edit/gap handling. Corrected existing QR fixture expectation: SQL NULL returns null, not undefined.

## Evidence

- Red Proxy regression: expected 200, actual 307 before fix.
- Red password-reset regression: legacy database import rejected before fix.
- Red backstop regression: selection limit 5 instead of 25 before fix.
- Red Open Play regression: continuous adjacent windows rejected with CLOSED before fix.
- Red restricted-role approval regression: overdue booking returned canApprove true before fix. Initial DB execution also exposed existing null-versus-undefined fixture mismatch, corrected in this change.
- `node --import ./test/register-loader.mjs --test test/fluid-cpu.test.ts test/ethn-password-reset.test.ts test/ethn-backstop.test.ts test/ethn-open-plays.test.ts test/ethn-booking-read.test.ts test/ethn-payment-decision.test.ts test/ethn-worker.test.ts`: exit 0; 14 passed, 3 database skips. Skips are not DB evidence.
- With ETHN_TEST_PG_BIN pointing at installed local PostgreSQL and ETHN_TEST_TEMP at approved temporary directory, `node scripts/verify-unified-local.mjs`: exit 0; 1 integration test passed, zero skipped. Applies current committed migration SQL to isolated cluster and executes restricted-role services. Evidence: `C:/Users/JKsars/AppData/Local/Temp/opencode/ethn-unified-akDUeA/tests.log`. Runner stopped and removed its own cluster data.
- `npm test`: exit 1; 545 tests, 518 passed, 1 failure, 26 skipped. Failure in concurrent finance edit: `test/no-instant-slicing.test.ts` identifies ISO slicing in `src/lib/admin/finance-cash-workbook.ts:35`. Finance edits were not made or reverted by this task. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/audit-fixes-tests.log`.
- `node node_modules/typescript/bin/tsc --noEmit --incremental false`: final exit 0. Earlier check caught transient concurrent finance type errors; final check supersedes those. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/audit-fixes-types.log`.
- `npm run build`: exit 0. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/audit-fixes-build.log`.
- `git diff --check`: exit 0; line-ending warnings only.

## Review

Direct review against pre-change HEAD `86846b06be59572ce45e1f28269980fc82b1ccb3` and approved conversation scope; no subagents launched. Standards: existing SQL authorization/locks, replay protection, storage/privacy boundaries and dependencies preserved. Spec: seven follow-ups addressed within approved boundaries; mail delay only mitigated, not eliminated. No additional blocking issue found in task-owned diff. Concurrent finance changes excluded from task commit.

No production, real Auth/Storage/SMTP, browser acceptance, existing-schema upgrade, or restore verification. No deployment claim. Build/typecheck reflect shared checkout at command time; concurrent edits can stale that evidence.
