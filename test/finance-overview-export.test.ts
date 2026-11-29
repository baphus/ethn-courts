import test from "node:test";
import assert from "node:assert/strict";
import { getFinanceExport } from "../src/lib/admin/ethn-finance.ts";
import { buildCashWorkbook } from "../src/lib/admin/finance-cash-workbook.ts";

const actor = "00000000-0000-4000-8000-000000000031";
function database(forbidden = false, oversized = false) {
  const queries: string[] = [];
  const client = {
    async query(sql: string) {
      queries.push(sql);
      if (sql.includes("staff_access")) return { rowCount: forbidden ? 0 : 1, rows: [] };
      if (sql.includes("transaction_timestamp")) return { rows: [{ now: new Date("2026-11-29T00:00:00Z") }] };
      if (sql.includes("FROM entries ORDER BY")) return { rows: oversized ? Array(50001).fill({}) : [
        { date: "2026-11-20", kind: "Booking receipt", id: "payment", reference: "B1", method: "cash", category: null, amount: "0.30", cashDelta: null, gcashDelta: null },
        { date: "2026-11-21", kind: "Recorded refund", id: "booking", reference: "B1", method: "cash", category: null, amount: "0.10", cashDelta: null, gcashDelta: null },
      ] };
      if (sql.includes("methods LEFT JOIN receipts")) return { rows: [{ id: "cash", name: "Cash", amount: "0.30" }, { id: "bank", name: "Bank", amount: "0.00" }] };
      if (sql.includes("FROM included JOIN")) return { rows: [{ id: "booking", code: "B1", customerName: "=Example Customer", status: "refunded", total: "10.00", receipts: "0.30", refunds: "0.10", paymentMethods: "Cash", receiptDates: "2026-11-20", approvalDates: "2026-11-21", schedule: "Court 1: 2026-12-03 09:00 – 2026-12-03 10:00" }] };
      return { rows: [] };
    }, release() {},
  };
  return { pool: { connect: async () => client } as unknown as Parameters<typeof getFinanceExport>[0], queries };
}

test("Finance export retains receipt scope, names and five reconcilable sheets", async () => {
  const { pool, queries } = database();
  const data = await getFinanceExport(pool, async () => actor, "2026-11-20", "2026-11-21");
  assert.equal(data.totals.net, "0.20");
  assert.equal(data.bookings[0].customerName, "=Example Customer");
  const sql = queries.find(sql => sql.includes("FROM included JOIN"))!;
  assert.match(sql, /coalesce\(p.received_at,p.verified_at\)/);
  assert.ok(queries.some(sql => sql.includes("extension_id IS NULL")));
  assert.match(sql, /UNION SELECT id FROM entries WHERE kind='Recorded refund'/);
  assert.doesNotMatch(sql, /guest_email|guest_phone|proof_id|accepted_reference|tracking_token/);
  assert.match(queries.at(-1)!, /^COMMIT$/);
  const sheets = buildCashWorkbook(data);
  assert.deepEqual(sheets.map(row => row.sheet), ["Summary", "Daily activity", "Payment methods", "Bookings", "Ledger"]);
  assert.deepEqual(sheets[1].data[1]?.slice(5), [0.30, 0, 0.30].map(value => ({ value, format: "#,##0.00" })));
  assert.deepEqual(sheets[1].data[2]?.slice(5), [0, 0.10, -0.10].map(value => ({ value, format: "#,##0.00" })));
  assert.equal(sheets[2].data.length, 3);
  assert.equal(sheets[3].data[1]?.[1], "'=Example Customer");
  assert.deepEqual(sheets[3].data[1]?.slice(4, 7), [10, 0.30, 0.10].map(value => ({ value, format: "#,##0.00" })));
  assert.equal(sheets[4].data[1]?.[2], "B1");
});

test("Finance export denies non-Owners and rejects oversized export before detail queries", async () => {
  const denied = database(true);
  await assert.rejects(getFinanceExport(denied.pool, async () => actor, "2026-11-20", "2026-11-21"), /FORBIDDEN/);
  assert.ok(!denied.queries.some(sql => sql.includes("FROM entries ORDER BY")));
  const large = database(false, true);
  await assert.rejects(getFinanceExport(large.pool, async () => actor, "2026-11-20", "2026-11-21"), /INVALID_INPUT/);
  assert.equal(large.queries.at(-1), "ROLLBACK");
  assert.ok(!large.queries.some(sql => sql.includes("FROM included JOIN")));
});
