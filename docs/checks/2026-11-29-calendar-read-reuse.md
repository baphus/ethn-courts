# Calendar selected-day read reuse and regression repair

Scope: remove initial range view's duplicate selected-day request without making navigation depend on parent read success. No server, SQL, authorization, HTTP cache, dependencies, or migrations changed.

- Parent response is tagged with request date and refresh revision.
- Range effect depends only on range key and mutation revision. Same-week selection and late parent responses do not restart it.
- Initial mounted range may reuse selected-day response; later range changes and mutation refreshes fetch every day independently, without waiting for the parent.
- Separate effect patches fresh parent data into the displayed days. A parent response arriving during range loading wins over that range's older selected-day result. Range startup clears previous response reference so mutation refresh cannot restore old parent data.
- Failed range dates remain unknown and loading terminates even when selected-day response is absent. Existing four-request concurrency stays unchanged.
- Booking-dialog saves refresh parent and range. Existing create/release refresh stays intact.
- Expected production cold weekly load: 7 calendar GETs instead of 8. Same-week selection does not refetch other six days. Counts are checked with controlled requests, not measured in a browser. No claim of one-request weekly/monthly loading.

Verification, all exit 0:

- `node --import ./test/register-loader.mjs --test test/admin-calendar-component.test.ts test/admin-calendar-range.test.ts test/admin-calendar-ui.test.ts`: 8 passed, 0 failed, 0 skipped.
- New component check transpiles and executes actual CalendarLayout with a small controlled state/effect harness and inert visual children. Checks initial reuse, same-week selection, changed-week loading without parent data, late parent success, mutation revision refresh, and terminal errors for failed reads. Not a real React renderer or DOM/browser acceptance test.
- Existing helper checks cover daily/weekly/monthly counts, mismatched seed, non-mutating filtering, failed dates and cancellation.
- `npx --no-install tsc --noEmit --incremental false`.
- `npm run build`: compilation, TypeScript and static generation successful.

No browser access, DB checks, benchmark or full-suite run. Real React scheduling, full parent/child integration and navigation/mutation browser acceptance remain unverified. Batching deferred until measurements justify it. Concurrent unrelated changes preserved.
