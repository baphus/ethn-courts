# Activity Logs implementation — 2026-11-29

## Scope

Replaced active Activity history table with date-grouped, newest-first Manila timeline. Enter-to-search, Who/What/When filter sections, installed Base UI combobox using house Input/tokens, existing dates/buttons/popover/pagination. Human-readable verbs and safe facts; UUIDs not displayed. Existing server Owner authorization preserved. Expanded registry covers current core Owner writers and customer booking steps; unmatched actor no longer assumed System. Current Owner names/email fallback resolved server-side; booking/customer/resource context uses existing restricted-role read paths. New settings name/rate edits capture before/after in existing transaction. No migration or new dependency.

## Evidence and limits

- Red tests observed for missing `internal.create` registry entry, readable-search parameters and settings change projection before implementation.
- Focused command: `node --import ./test/register-loader.mjs --test test/ethn-activity*.test.ts test/ethn-activity*.test.tsx test/ethn-audit-read.test.ts test/ethn-new-action-projection.test.ts`: 8 passed, 0 failed, 1 conditional DB skip, exit 0 at that checkpoint.
- Later rendered search/timeline check: `node --import ./test/register-loader.mjs --test test/ethn-activity-timeline.test.tsx`: 2 passed, exit 0.
- `npx --no-install tsc --noEmit --incremental false`: exit 0 before final small review edits.
- `npm run build`: exit 0 before final small review edits. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/activity-build.log`.
- Full-suite command was user-cancelled. Captured log contains 522 tests, 496 passed, 0 failed, 26 skipped, but command completion/exit status was not verified. Not claimed as completed suite evidence. Log: `C:/Users/JKsars/AppData/Local/Temp/opencode/activity-full-tests.log`.
- User subsequently requested tests skipped because another agent is working. No further tests/type/build run. Final review changes (portable grouping, scheduled-span wording, associated combobox trigger labels and copy) have no fresh runtime validation.
- Direct standards/spec review performed against working changes and approved research spec. No specialist launched. Unrelated concurrent landing/Open Play/CPU files excluded from this commit.

## Remaining risks

No browser driven, migration run, hosted data accessed, or disposable DB integration run. Restricted-role joins/query plans and real Auth name enrichment unverified. Search/count can scan history; returned pagination limits do not bound total scan cost. Current names/resource labels are enrichment, not historical snapshots. Old/deleted context uses honest fallback. Detailed before/after limited to new settings court-name/rate changes; other events use safe existing facts/fallback. No claim every Owner mutation has newly instrumented before/after coverage. Profile audit remains existing best effort after Auth update. Retention unchanged; sensitive reads/exports/failures intentionally outside scope.
