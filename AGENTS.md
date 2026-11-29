# AGENTS.md — ETHN courts

Single-package Next.js 16 / React 19 app, npm with `package-lock.json`, Node 22.6+. ETHN booking and venue administration are locally implemented; this is not a production-ready deployment. Legacy fork code remains alongside active ETHN code.

## Find current truth

- Before behavior changes, read `README.md`, relevant API/feature docs and recent `docs/checks/`. Check active page/service wiring: old components and legacy reads do not establish supported workflows.
- Reconcile `docs/checks/2026-11-24-unified-bookings-implementation.md` with newer checks, especially `docs/checks/2026-11-29-mixed-rate-booking.md`, and active routes/services. `README.md`, `docs/LOCAL-CUTOVER-STATUS.md` and feature docs can lag source: full-refund-only, archive, held walk-in and extension-management claims are not current public workflow contracts.
- Historical fork requirements, `docs/DECISIONS.md` and offline-draft claims in `db/ethn/README.md` are reference, not current architecture or deployment evidence.

## Commands and files

- `npm run dev`, `npm run build`, `npm start`.
- `npm test`: Node test runner with `test/register-loader.mjs`. Conditional database tests need separately configured disposable databases; skipped tests are not verification.
- `npx --no-install tsc --noEmit --incremental false` checks types without updating incremental artifacts.
- ETHN migration scripts: `npm run db:status`, `npm run db:migrate`, `npm run db:generate -- --name=descriptive_change`. Read `docs/ethn-drizzle-migrations.md` before using them; migration execution needs separate target-specific authorization.
- Do not add tooling without asking. Leave generated `.next/`, `node_modules/`, `tsconfig.tsbuildinfo` and `next-env.d.ts` alone. Legacy `drizzle/` is archival; active ETHN migration SQL and generated metadata belong in `db/ethn-migrations/`.

## Active scope and boundaries

- Active `/api/ethn/` services use server-side SQL transactions, not legacy RPCs or ORM queries. Booking/payment logic lives in `src/lib/booking/` and `src/lib/admin/ethn-*.ts`; verify actual callers before editing similarly named legacy modules.
- Owner is the only active admin role (`db/ethn-migrations/0003_owner_only_admin.sql`). Use Owner for admin workflows; `ethn.staff_access` is a legacy table name, not a separate active role.
- Active workflows include customer availability/checkout/proof/private tracking; Owner payment review, unified bookings and direct internal creation; settings/pricing/hours/access/court setup; calendar blocks, Activity Logs, finance/XLSX, sales/expenses, outcomes, Open Plays and persistent inbox. First-owner bootstrap uses `/setup`; read `README.md` before changing its Auth/SQL recovery and authorization rules. Setup never reopens for disabled memberships; Owner access management preserves at least one enabled Owner.
- Scheduling uses Asia/Manila operating dates, configured hours, interval/minimum/anchor/horizon and server-resolved rates. Customer checkout supports separated non-overlapping time blocks per court. Customer checkout and direct creation accept continuous time across adjacent price windows, storing each rate segment separately under one total; minimum duration applies to continuous time, not each price segment. Gaps, missing rates, alignment and occupied allocations still reject. Preserve transactional locks, exclusion constraints, idempotency and changed-price acknowledgement.
- Payment instructions are configurable, with immutable versioned public QR images and checkout method snapshots. Online submission requires a screenshot; reference/claimed amount are optional. Owner approval attests full payment against the locked total, not proof of an automatic transfer verification. Non-cash internal creation requires a verified transfer ID; duplicate references are constrained per method (`0010_unique_payment_transfer.sql`). Internal creation confirms booking, allocations and accepted full payment atomically without a hold; it accepts multiple courts, multiple non-overlapping whole-hour-bounded blocks per court (each continuous block must meet the configured minimum duration), cash or an enabled configured method, and optional customer email/actual receipt time.
- Active booking actions are cancellation through the refund endpoint and permanent Delete, not archive or a standalone cancel route. Cancellation requires a confirmed booking before its first start, no held/pending/confirmed extension, and exactly one accepted payment equal to its total. It records an already-returned amount from zero through the total (omitted amount defaults to full), releases booked time, and retains payment history; positive refunds produce `refunded`, zero produces `cancelled`. ETHN sends no money. Do not infer unrestricted rescheduling or payment-provider integration.
- Permanent Delete requires Owner authorization and a reason; with migration `0014_allow_audited_paid_booking_deletion.sql`, it can erase paid bookings, payments/refunds and linked history, changing historical finance totals. It neither refunds nor notifies customers. Future time reopens; the current allocation interval stays anonymously blocked. Detached deletion audit and replay protection remain; private proofs use deferred cleanup/retries (`/api/cron/ethn-deleted-proofs`), and existing signed URLs may survive until removal/expiry. Distinguish this destructive action from cancellation.
- Held walk-in workflow is replaced by direct internal creation, including the `/api/ethn/admin/walk-ins` compatibility route. Extension management/write endpoints are retired; historical reads, receipts and confirmed time remain. Before rollout, reconcile held/pending extensions to zero using `docs/ethn-extension-refund-retirement.md`; current cleanup does not resolve them. Late-payment exception review is removed: retained late proof supports private reconciliation only, without restoring court time (`docs/ethn-exceptions-api.md`).
- Open Plays are informational listings, not seat enrollment or in-app event payments. Venue sessions reserve court time through linked blocks; customer listings depend on eligible confirmed bookings and Owner moderation. Reclub meet links are optional and validated when supplied. Venue Host is Owner-only, never public. Read `docs/ethn-open-plays-contract.md` for listing/notification rules; its original slice section is historical.
- Finance has distinct approval-date booking revenue and receipt-date cash reports; preserve their different eligibility/date rules (`docs/ethn-finance-contract.md`). External refunds reduce cash net, not gross receipts. Expense edits/deletes use revision checks; Sales supports audited add/edit/soft-delete, with historical corrections retained and new sale corrections retired (`docs/ethn-sales-contract.md`). XLSX exports exclude customer contact details, private proofs, tracking capabilities and external transfer references.
- Activity Logs expose Owner-authorized, allowlisted human-readable facts, not raw audit JSON. Current names/resource labels are enrichment, not historical identity snapshots; missing context uses an honest fallback. Read `docs/checks/2026-11-29-activity-logs.md` before extending projections.
- Retired legacy methods return 410; consult `docs/ETHN-CUTOVER-API.md` before changing them. Preserve retirement rather than reconnecting legacy business RPCs.
- Mail is opt-in and at least once; see `docs/ethn-mail.md`. Persistent inbox is fallback for optional browser push; VAPID provisioning and real-device delivery remain unverified. ETHN cron endpoints require `CRON_SECRET`. `vercel.json` includes every-minute `/api/cron/ethn-operations` plus legacy cron entries; configuration is not evidence of deployed scheduling or ETHN outbox/inbox/push coverage.

## Database and security

- SQL-first Drizzle history in `db/ethn-migrations/` is the active migration path: baseline `0000` includes reference schema through 0028 (both 0026 files), followed by upgrades currently through `0018_certain_riptide.sql`. Inspect committed SQL and `meta/_journal.json` for the actual chain; older documented migration counts lag. `db/ethn/` remains reference/fresh-test fixtures, not the complete current upgrade path. Never apply both chains to one database, rewrite applied migrations or use schema push. Default `drizzle.config.ts`, `src/db/schema.ts`, `drizzle/` and `supabase/` are legacy-only.
- Migration runner uses dedicated `ETHN_MIGRATION_DATABASE_URL` and separate history; it refuses untracked existing ETHN schemas rather than adopting/resetting them. Existing/hosted upgrades require reviewed history, backup/restore and cutover plans, including expiry/policy for held checkouts without payment-method snapshots. See `docs/ethn-drizzle-migrations.md`.
- Runtime uses separately provisioned restricted `ethn_checkout`, never postgres, migration owner, superuser or BYPASSRLS. Validate effective grants/RLS as well as server authorization. Remote DB requires verified TLS CA; non-TLS exception is disposable development/test loopback only.
- Browser Auth and private Storage must target the same ETHN project. Storage service credentials, private proof keys and tracking capabilities remain server-restricted; public venue payment QR images are distinct from private customer proofs. Never log or commit credentials, payment data or private proofs. Use `.env.example`; no legacy credential fallback.

## Verification and launch gates

- Run focused tests plus applicable type/build checks. `docs/checks/2026-11-29-mixed-rate-booking.md` records 507 passing tests, zero failures, 26 skips, and type/build success; this supersedes the November 24 full-suite failure. These are historical results, not current pass claims. Mixed-rate writes used transaction fakes, not fresh restricted-role database integration; rerun relevant checks after changes.
- Read dated checks for exact scope: later hosted-schema records exist, while the November 24 Unified Bookings migration has only disposable-local verification and no browser acceptance. Earlier hosted/browser records do not prove current deployment.
- Do not drive a browser without explicit permission for that specific request. Ask the user to verify UI or grant permission first. Never access production data, modify hosted services, reset databases or run migrations without separate authorization.
- Launch still requires owner-approved payment instructions/rates/policies, host/domain and commercial eligibility, pool limits/lifecycle, deployed authenticated scheduling, live mail/push validation where enabled, backups/restore and explicit deployment approval. Loopback origin repair is development-only; production proxy/canonical-origin/Host handling needs review. Rate limits are per-process, not distributed protection.

## Agent skills

### Issue tracker

Issues and specs live in local Markdown under `.scratch/<feature>/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Use the five default triage labels. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `CONTEXT.md` and `docs/adr/`. Before domain exploration or naming concepts, read `docs/agents/domain.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
