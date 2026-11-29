# ETHN Activity Logs read contract

Updated 2026-11-29. Owner-only `GET /api/ethn/admin/activity`, private/no-store. Active UI: `/admin/activity` mounts `activity-log.tsx` and `activity-timeline.tsx`. Older `audit-table.tsx` is not active.

## Authorization and storage

Current authenticated enabled Owner required before reading audit data or resolving Owner names. Restricted `ethn_checkout` runtime role remains mandatory. Existing `ethn.audit` insert/select grants and RLS are reused; no migration or new grants introduced. Logs remain read-only. No export, page-view, private-proof-read, failed-request or click instrumentation added.

Owner display names/email fallback come from existing server-only same-project Auth lookup. Lookup failures use Owner fallback and do not expose errors. Names are current identity enrichment, not historical name snapshots. Customer names and schedule context come from authorized booking joins. Court, sale description and expense title are current resource labels, not reconstructed historical values. Deletion can remove context. No raw Auth metadata or customer contact details returned.

## Query

`from`, `to`: inclusive real Manila event dates, not booking dates. Both supplied: at most 93 calendar days. No implicit current-day restriction.

`q`: trimmed readable search, max 100 characters; reject controls/empty strings. Literal case-insensitive substring match against booking customer names, current resource labels, resolved Owner names and readable action verbs. Escape SQL LIKE wildcards. No arbitrary detail/JSON, email/phone, reference, proof, hash or capability search. Old missing context cannot match. This replaces UUID/action-code search.

`actor`: `owner|customer|system|unavailable`. `owner`: canonical target Owner UUID for internal filtering only. `category`: registry category. `action`: exact registered event code. Unknown, empty or duplicated parameters rejected. Actor/Owner/category/action filters combine with AND; UI clears dependent action/Owner selections when their parent filter changes.

`page`: default 1, maximum 1000. `limit`: default 20, maximum 50. Stable `created_at DESC,id DESC`; count/page share repeatable-read snapshot. Queries parameterized; no raw DB errors. Current search/count may scan history; pagination bounds returned rows, not scanned rows. Revisit indexing/query plans with measured volume.

## Response and safe projection

Returns `{rows,page,limit,total,actions,owners}`. Actions/category/verbs owned by `src/lib/admin/activity-events.ts`. Owner options contain internal IDs and safe labels; IDs never displayed as labels. Rows retain internal event/booking IDs for stable keys and authorized navigation, action code and older explicit `detail` projection for compatibility. UI renders only readable fields: `actorName`, `actorLabel`, `label`, `summary`, `context`, `category`, `facts`, `occurredAt`.

Display text is length/control checked and UUID substrings redacted. No raw actor, arbitrary audit JSON, transfer/payment references, tracking capabilities, credentials, private proof/storage paths, account numbers, or customer email/phone. Existing detail allowlist remains explicit; it is not rendered. Unknown actions become generic recorded activity with no detail/facts.

Only verified staff membership matches actor text. Current Owner actions display Owner. Customer checkout/submission/proof-reservation actions display Customer unless verified staff actor. Only literal known `system` actor displays System; unmatched actors display Actor unavailable, never inferred automation.

Safe facts include selected decimal amounts for checkout/internal/walk-in/expense/refund events; selected booking decision reasons; access enabled/disabled; Open Play visibility; and bounded court-name/hourly-rate changes for new `settings.update` events. Amount sources are action-specific; sale writer stores cents, so sale values are not blindly treated as peso decimals. Refund wording explicitly says external recording, not an ETHN transfer. Proof reservation is not presented as successful upload.

New settings changes capture safe name/rate before/after values in existing transaction; old events show Detailed changes not recorded. Other workflows retain existing writer payloads and truthful generic detail fallbacks. No claim of historical before/after reconstruction or complete mutation instrumentation.

## UI

Everyone default. Date-grouped newest-first timeline, Manila clock and exact expanded timestamp. Enter submits readable search with no Search button. Existing popover contains Who (actor/Owner), What (category/action), When (dates), Apply/Clear footer. Combobox uses installed Base UI plus house Input/tokens; dates/buttons/pagination reuse existing components. No new dependency, comments, saved views, live feed or retention job.

## Verification boundaries

Focused tests cover projection/registry, safe changes, service query/auth/validation, server-rendered timeline/search and Manila day grouping. Conditional database test needs separately authorized disposable target; skipped test is not DB verification. Browser acceptance, restricted-role joins/query plans, keyboard/mobile combobox interactions and real Auth enrichment require separate verification. No production data or hosted operations authorized by this change.
