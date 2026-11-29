import test from "node:test";
import assert from "node:assert/strict";
import { getEthnAuditRead } from "../src/lib/admin/ethn-audit-read";
const owner = "00000000-0000-4000-8000-000000000041";
test("readable activity search and Who/What filters preserve owner authorization and bounded SQL", async () => {
  const calls: {sql:string; values:unknown[]}[] = [];
  const pool = { connect: async () => ({ release() {}, async query(sql:string, values:unknown[] = []) {
    calls.push({sql,values});
    if (sql.includes("SELECT 1 FROM ethn.staff_access")) return {rows:[{}]};
    if (sql.includes("SELECT user_id::text AS id")) return {rows:[{id:owner}]};
    if (sql.includes("count(*)")) return {rows:[{total:"0"}]};
    return {rows:[]};
  } }) };
  const result = await getEthnAuditRead(pool as never, async () => owner, new URL("http://local/api?q=Ana%20Reyes&actor=customer&category=bookings"));
  assert.equal(result.total,0);
  const count = calls.find(c => c.sql.includes("count(*)"))!;
  assert.ok(count.sql.includes("guest_name"));
  assert.ok(count.values.includes("%Ana Reyes%"));
  assert.ok(count.values.includes("customer"));
  await assert.rejects(getEthnAuditRead(pool as never, async()=>null,new URL("http://local/api")),/UNAUTHENTICATED/);
  await assert.rejects(getEthnAuditRead(pool as never, async()=>owner,new URL("http://local/api?category=secret")),/INVALID_INPUT/);
});
