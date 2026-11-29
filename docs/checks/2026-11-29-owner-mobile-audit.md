# Owner mobile audit

Baseline recorded before source fixes. Used the current Owner components in an isolated loopback copy with synthetic Owner identity and read-only synthetic HTTP responses. No hosted login, records or writes. Chromium widths: 320, 390 and 768 CSS px; screenshots and DOM geometry are under `C:/Users/JKsars/AppData/Local/Temp/opencode/ethn-owner-mobile-3606d16e/`.

## Confirmed baseline findings

| Surface | What breaks | Reproduce |
| --- | --- | --- |
| Dashboard analytics | Peak-hours table sets a 576 px intrinsic track in the single-column layout. The heatmap does not scroll inside its card, and both Payment methods and Court occupancy are clipped along with it. The shell hides page overflow, so document width alone misses the bug. | Load dashboard with 18 heatmap hours at 320, 390 or 768 px and scroll to Peak hours. At 320 px the card reaches x=594 in a workspace ending at x=304. |
| Dashboard and Finance | Full peso totals overlap adjacent cards or clip outside a two-column KPI row. | At 320 and 390 px use a total of ₱1,234,567.89. At 320 px the value needs 150 px in a 104 px text area. |
| Dashboard chart | Amount and explanatory label form one oversized flex item on the narrow chart. Small segmented and month controls are harder to tap. | At 320 px inspect the collections chart below the KPI cards; switch chart metrics. |
| Dashboard upcoming schedule | Three columns appear at 768 px even though the desktop sidebar leaves only 432 px to the widget. Avatar, customer and status crowd out each other. | At 768 px load an evening booking with a real-length name. The row needs 133 px in 107 px of inner width. |
| Dashboard shell | Unread summary toast covers the mobile navigation and page title. Fixed view switch overlays dashboard content while scrolling. | Open `/admin` at 320 px with unread notifications. |
| Dashboard data grids | Wide heatmap and booking-window table have no visible swipe cue or explicit keyboard focus target. Booking-window court names consume space that should remain available for hours. | At 320 px reach either grid, then try to scroll without losing weekday/court context. |
| Open Plays | Long court names force sessions off-screen; actions are partially clipped. | At 320 or 390 px load a session with a long court name. At 320 px the card reaches x=445. |
| Calendar / Courts event dialog | A long unbroken court name widens the dialog grid past its viewport-constrained frame. Inputs and submit actions spill right. | Open **Create event** on Calendar at 320 px with the long-name court. Form ends at x=451 in a dialog ending at x=304. Courts uses the same dialog for Add closure. |
| New booking | Review footer spans the whole viewport at 768 px, covering the sidebar footer. A long court header also makes its column take disproportionate width. | Open New booking at 768 px with desktop sidebar expanded and available hours loaded. |

## Coverage

Dashboard (including occupancy filter), Calendar, Bookings list, new booking, booking detail, Open Plays, Notifications, Finance, Payment instructions, Courts, Timing policy, Owner access, Activity history and Settings. Existing contained scroll regions on the calendar, booking views, inbox, finance and activity views are not document overflow. Retired routes/redirect aliases are not separate main pages. New booking's initial fixture returned the wrong month-shaped payload; populated coverage uses a corrected fixture before implementation. No real-device or backend acceptance is implied.

## Fixes and verification

- Dashboard widgets now size to the workspace rather than the viewport or the heatmap's intrinsic width. KPI cards reflow without abbreviating money. The chart header wraps; schedule cards no longer force three cramped columns. The dismissible unread summary stays in normal page flow, leaving the mobile sidebar trigger usable. Follow-up user request restored the floating bottom view switch: centered in the mobile viewport and the desktop content frame, with sidebar-expanded/collapsed offsets and safe-area spacing.
- Heatmap and booking-window tables keep semantic headers, scroll within labeled keyboard-focusable regions, and pin their row labels. Exact values and all hours remain available.
- Long court names wrap in Open Plays, the Calendar/Courts event dialog, and new-booking column headers. The new-booking review bar sticks inside its form, not across the sidebar.
- Chromium: all 14 routes had zero unintended horizontal overflow at 320, 390 and 768 px. Dashboard checks also cleared 1024 and 1280 px. Tested dashboard view switch, occupancy/filter states, unread dismissal and unread inbox navigation, sidebar opening with the unread summary present, and Arrow Right scrolling in both dashboard grids. Tested Calendar event and Courts closure/edit dialogs, Open Play creation, Finance approval report and sale/expense forms at all three audit widths. At 768 px the booking review bar began at x=265, inside the workspace beginning at x=241.
- TypeScript (`npx --no-install tsc --noEmit --incremental false`), `git diff --check`, and `npm run build -- --webpack` passed. The build ran in a credential-free source copy; the default Turbopack command could not resolve Next.js through that copy's external `node_modules` junction. Initial focused Node run found a stale dashboard badge assertion. Follow-up aligned it with the intentional removal in `06bb048`, added a non-fixed view-switch guard, and updated stale assertions for the booking date strip and shared sale editor. The origin check now covers the active sale update/delete route rather than the retired 410 correction route. No application code changed in the follow-up. `npm test`: 512 tests, 486 passed, 0 failed, 26 skipped.
