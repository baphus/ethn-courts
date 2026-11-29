import test from "node:test";
import assert from "node:assert/strict";
import { projectEthnAuditRow } from "../src/lib/admin/ethn-audit-read";

const actor = "00000000-0000-4000-8000-000000000041";
test("activity logs recognize current Owner workflows and never mislabel missing actors as System", () => {
  for (const action of ["internal.create", "booking.cancel", "booking.refund", "court.details", "contact.update", "payment_method.save", "owner.bootstrap", "admin_profile.update", "open_play.edit", "open_play.moderate"]) {
    const row = projectEthnAuditRow({ id: "1", created_at: new Date(0), actor, action, detail: { trackingToken: "secret", reference: "secret" } }, new Set());
    assert.notEqual(row.action, "unknown", action);
    assert.equal(row.actorLabel, "Actor unavailable");
    assert.ok(!JSON.stringify(row).includes("secret"));
  }
});
