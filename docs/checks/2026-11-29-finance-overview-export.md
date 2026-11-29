# Finance overview and expanded XLSX — 2026-11-29

## Scope

- Receipt-date Finance overview remains default; approval-date report is collapsed and fetched only while open. No date/eligibility rules changed.
- Five summary cards include recorded refunds. Trend groups receipts versus outflows. Booking-only payment-method donut follows dashboard styling, with zero methods retained in legend and no empty slices.
- Sales/Expenses tabs preserve mounted forms, search and retry state; keyboard arrows/Home/End switch tabs. Expense-category detail remains collapsed.
- Owner-only export includes Summary, Daily activity, Payment methods, Bookings and Ledger. Booking rows follow receipt/refund activity in selected Manila dates, not play dates. Full booking totals are distinct from period receipts/refunds. Customer names are now explicitly included; contacts, private proofs/capabilities and external transfer references remain excluded.
- Repeatable-read export snapshot, authorization and 50,000-entry rejection retained. No migration or dependency added.

## Evidence

- `node --test --import ./test/register-loader.mjs test/finance-cash-workbook.test.ts test/finance-ui-export.test.ts test/finance-overview-export.test.ts`: exit 0; 4 passed, 0 failed, 0 skipped. Covers signed centavos, workbook serialization, daily reconciliation, five sheets, booking details, authorized projection and oversized/unauthorized failure using transaction fakes.
- `npx --no-install tsc --noEmit --incremental false`: exit 0.
- `npm run build`: exit 0; log `C:\Users\JKsars\AppData\Local\Temp\opencode\ethn-finance-build.log` includes static/dynamic route output.
- Focused `git diff --check`: exit 0.

## Limits

No browser authorization given: visual rendering, keyboard behavior in browser and downloaded workbook acceptance unverified. SQL detail projection has not run against a restricted-role disposable PostgreSQL target; transaction-fake checks do not establish SQL validity or effective grants/RLS. Existing conditional database test assertions updated but not executed. Full suite not run. Working tree contains unrelated concurrent edits; not modified as part of this scope. No hosted access or migration performed.
