# Activity Logs — research and review proposal

Date: 2026-11-29. Status: proposal, not implementation or deployment evidence.

## Goal

Rename Activity history to Activity Logs. Replace UUID-heavy table with human-readable, verb-led chronological timeline. Cover supported Owner actions, with honest attribution and useful context. Review scope before implementation.

## Primary-source findings

- [Shopify store activity logs](https://help.shopify.com/en/manual/shopify-admin/activity-logs): each entry identifies date, actor, surface, action and resource; entry details can show changed fields and values. Filters include actor, resource, action and date. Missing actors are explicitly unavailable, not assumed automated. Recording has start dates; missing historical events are not reconstructed.
- [Shopify Timeline](https://help.shopify.com/en/manual/shopify-admin/productivity-tools/timeline): resource-specific detailed history and contextual links. Borrow chronological readability and links, not editable comments; comments are not audit events.
- [Linear audit log](https://linear.app/docs/audit-log): owner-only access, event-type filtering, named actors and distinct security/account-access events. Borrow restricted access and quiet filtering, not its retention policy or SIEM infrastructure.
- [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html): record when/where/who/what, action, target, outcome and relevant reason. Separate operational/audit purpose from security logging. Avoid alarm fog; protect integrity and access. Exclude credentials, tokens and sensitive payment/personal data. Use structured, validated data and verify logging failures and access controls.

These are documented patterns, not a visual benchmark ranking. Web search failed with HTTP 402. Direct first-party docs above were retrieved; GitHub Docs fetch redirected to its llms index, so GitHub article claims are excluded. No browser used.

## Current source evidence

- Active page: `src/app/admin/activity/page.tsx` mounts `activity-log.tsx`, not older `audit-table.tsx`.
- `activity-log.tsx`: table; generic repeated labels; visible actor/booking UUIDs; UUID-only booking search; date/action filters; pagination.
- `src/lib/admin/ethn-audit-read.ts`: Owner authorization and explicit safe projection already exist. Static action registry falls behind writers. Many known actions have no projected details. Unknown actions fall back to generic Activity.
- Writer/read mismatch includes `internal.create`, `booking.cancel`, `booking.refund`, `booking.archive`, `court.details`, `contact.update`, `payment_method.save`, `owner.bootstrap`, `admin_profile.update`, `open_play.edit`. Existing writer names must be verified and centrally represented, not guessed by splitting strings.
- Unmatched actors currently become System except three customer-origin actions. That does not establish automation; proposal distinguishes known system actors from unavailable identity.
- Existing read contract intentionally forbids some money, identity and payment details. Richer summaries require explicit allowlist/contract decisions, not exposing raw JSON: `docs/ethn-audit-read-contract.md`.

## Recommended function and presentation

- Page title Activity Logs; Owner-only access stays. Default feed Owner actions; optional actor-type filter for customer/system context if approved.
- Newest first, deterministic timestamp plus event-ID order. Group by Today, Yesterday, then absolute Manila dates. Show clock time and explicit Asia/Manila timezone; exact timestamp in accessible details.
- Single vertical timeline; small category icons, subtle connecting line, no horizontal table. Compact readable entries, mobile stacks naturally.
- Sentence grammar: actor + past-tense verb + affected resource. Secondary line gives court/date/time or other safe context. No repeated label/summary.
- Details expand in place: readable changed-field labels with Before and After values, reason, outcome and related-record link. Missing old values explicitly say Not recorded. No raw JSON, action codes or UUIDs, including details and fallback labels.
- Names and descriptive booking context replace visible UUIDs. Keep internal keys server-side/for authorized navigation; do not create truncated pseudo-reference IDs. Use existing public reference only if verified to exist. No tracking capability in URLs or logs.
- Prefer safe actor and target snapshots for new events, so deletion or rename does not erase meaning. Historical enrichment must be labeled honestly; no fabricated old names or old values. Confirm available identity source and restricted DB grants before designing joins.
- Search readable names/resources; filters by Owner, category, action and event date. Implement bounded server-side search over approved fields, not arbitrary JSON. Human-readable action labels. Clear filters and predictable pagination; no auto-scroll or live reordering while reading.
- Keep events read-only. Correction produces a new event. Mutations and audit insert share transaction when feasible. Idempotent retries and no-op saves should not create duplicate change events.

## Proposed coverage checklist (not verified complete)

1. Bookings: direct creation/held walk-ins, payment approval/rejection, eligible cancellation, recorded external refund, archive, completion and no-show changes. Historical retired activity remains readable; no retired feature reactivation.
2. Finance: create/edit/delete sales and expenses, correction records.
3. Venue: court creation/details/photos/status where supported, pricing/hours, timing, contact/general settings, calendar blocks, payment instructions/QR updates, Open Play create/edit/remove.
4. Owner access/profile: bootstrap, grant/disable/enable access, profile changes.
5. Read/security-sensitive events: report export, private-proof access, authentication and failed access attempts need separate callsite/provider investigation. Do not claim these are already audited. Recommendation: include sensitive reads/exports with distinct outcomes; exclude ordinary clicks, filters, page visits and refreshes from business timeline.
6. Customer/system events: separate filter/context, not mislabeled Owner actions. Explicit automated versus unknown actor classification.

## Example copy (fictional; not real records)

- Maria Santos approved payment for Ana Reyes’s booking. Court 2 · 29 Nov · 6–8 PM.
- Maria Santos changed Court 2’s hourly rate. Before: ₱400/hour. After: ₱450/hour.
- Luis Cruz recorded an external refund for Ana Reyes’s booking. This records money returned outside ETHN; ETHN did not send money.
- Maria Santos disabled Owner access for Luis Cruz.

## Superseding review decisions — grilling rounds

These decisions supersede broader recommendations elsewhere in this note:

- Keep simplest existing audit system. Scope: customer booking/proof steps and core Owner booking/payment/attendance/cancel/refund/archive, finance, venue/settings/payment methods, calendar/Open Play, access/profile workflows.
- Completed business actions only. Rejection and cancellation are completed decisions, not failed requests. No new export/read/failed-attempt/click tracking, security dashboard or Auth-provider integration.
- Default Everyone, newest first; actor filter includes Owners, Customers, System and Actor unavailable. Group by Manila dates; retain existing pagination/page size.
- Compact verb-led row plus optional inline details and explicit related-record link. No modal or side panel. No UUIDs, raw action codes or JSON in displayed content.
- Reuse design-system search, combobox, dates, buttons, disclosure and pagination. Combobox filter options. Search readable available Owner/customer names and resource labels; bounded server-side matching. Search submits with Enter, without a separate Search button. Filter panel uses distinct Who (actor type and specific Owner), What (category and action), and When (event date range) sections, followed by Apply filters and Clear filters. No saved views/live search.
- Display minimal authorized identity: Owner names with email fallback; customer names only in booking context, no customer phone/email. Relevant safe amounts and field changes allowed; no account numbers, transfer references, proofs, private links, tracking capabilities or credentials.
- Old events get honest fallbacks, not reconstructed history. New events capture only necessary safe context. Missing historical context may limit search. System classification must be explicit, not inferred from missing identity.
- No automatic deletion added; retention unchanged. No promise of permanent retention or compliance.
- Shared functional spec confirmed. Revised visual direction approved: no Search button (Enter submits); filter sections Who / What / When with shared Apply filters and Clear filters footer. Approval covers visual direction, not yet app implementation. Browser driving, migrations and hosted access still require separate authorization.

## Acceptance for later implementation

Audit every active Owner mutation and sensitive-read boundary against an event inventory. Tests cover safe projection and exact copy, registered actions, missing actors/targets, historical/unknown events, before/after and money semantics, no visible UUID or sensitive-data leakage, auth, filters, Manila boundaries and pagination. Run focused tests and applicable type/build checks. Browser acceptance needs separate explicit permission. No migration, hosted operation or production-data access authorized by this proposal.

## Reviewed direction

User selected Owner-first with optional customer/system context and changes plus sensitive access. Additional requirements: show customer actions too; search and filters must consistently reuse existing design-system components where possible; filter options must use comboboxes.

Customer actions are included in scope, not discarded. Proposed actor filter: Everyone / Owners / Customers / System / Actor unavailable, plus a specific Owner selector where identity is available. Final default should make included customer activity discoverable rather than silently hiding it.

Use existing search, combobox, date, button, disclosure and pagination primitives. No bespoke filter widget or new dependency. A visual mockup should follow this scope and reuse actual ETHN theme; no interface code changes yet. Sensitive-read coverage requires route/provider investigation; approval of scope is not authorization for production access, migrations or browser driving.
