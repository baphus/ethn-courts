import test from "node:test";
import assert from "node:assert/strict";
import { validateInternalBooking } from "../src/lib/admin/ethn-internal-booking";
import { projectEthnAuditRow } from "../src/lib/admin/ethn-audit-read";

const valid = {
  date: "2026-12-01",
  ranges: [{ courtId: "1", start: "2026-12-01T08:00:00.000Z", end: "2026-12-01T09:00:00.000Z" }],
  guestName: "Alex Reyes",
  guestPhone: null,
  guestEmail: null,
  method: "cash",
  reference: null,
  displayedTotal: "200.00",
  settingsVersion: "1",
  paymentReceived: true,
  idempotencyKey: "remarks-test-key",
};

test("internal booking accepts a trimmed remark and rejects one over 500 characters", () => {
  assert.equal(validateInternalBooking({ ...valid, remarks: "  Yoga Session  " }).remarks, "Yoga Session");
  assert.throws(() => validateInternalBooking({ ...valid, remarks: "x".repeat(501) }), /INVALID_INPUT/);
});

test("internal-booking activity exposes an allowlisted remark", () => {
  const row = projectEthnAuditRow({ id: "1", action: "internal.create", actor: "00000000-0000-4000-8000-000000000021", created_at: new Date(), detail: { total: "200.00", remarks: "Yoga Session" } }, new Set(["00000000-0000-4000-8000-000000000021"]));
  assert.deepEqual(row.facts, [{ label: "Amount", value: "₱200.00" }, { label: "Remarks", value: "Yoga Session" }]);
});
