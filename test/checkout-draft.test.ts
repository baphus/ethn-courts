import { test } from "node:test";
import assert from "node:assert/strict";
import { resumableCheckout } from "../src/lib/booking/checkout-draft";

const now = Date.parse("2026-12-15T10:00:00Z");
const draft = (over: Record<string, unknown> = {}) => ({
  owner: "owner-1",
  date: "2026-12-15",
  checkout: { checkoutId: "checkout-1", expiresAt: "2026-12-15T10:15:00Z" },
  ...over,
});

test("a running hold resumes with its original deadline", () => {
  const value = resumableCheckout(draft(), now);
  assert.equal(value?.checkout?.expiresAt, "2026-12-15T10:15:00Z");
});

test("an expired hold with an uploaded screenshot still resumes for late evidence", () => {
  assert.ok(resumableCheckout(draft({ uploaded: true }), now + 60 * 60_000));
});

test("an expired hold with a reserved proof still resumes for late evidence", () => {
  assert.ok(resumableCheckout(draft({ reservationId: "reservation-1" }), now + 60 * 60_000));
});

test("an expired hold without proof is discarded, so it cannot trap the customer", () => {
  assert.equal(resumableCheckout(draft(), now + 60 * 60_000), null);
});

test("a saved checkout missing its identity is discarded", () => {
  assert.equal(resumableCheckout(draft({ owner: "" }), now), null);
  assert.equal(resumableCheckout(draft({ checkout: { expiresAt: "2026-12-15T10:15:00Z" } }), now), null);
  assert.equal(resumableCheckout(draft({ date: "" }), now), null);
  assert.equal(resumableCheckout(null, now), null);
});

test("an unparseable deadline without proof is discarded", () => {
  assert.equal(resumableCheckout(draft({ checkout: { checkoutId: "checkout-1", expiresAt: "" } }), now), null);
});
