import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import {manilaDateStr} from '../src/lib/booking/slots';
import { ethnBookingDetail, ethnDashboard, searchEthnBookings } from "../src/lib/admin/ethn-booking-read";

const url = process.env.ETHN_ADMIN_BOOKING_READ_TEST_DATABASE_URL;
const adminUrl = process.env.ETHN_ADMIN_BOOKING_READ_TEST_ADMIN_URL;
const owner = "00000000-0000-4000-8000-000000000021", staff = "00000000-0000-4000-8000-000000000022", disabled = "00000000-0000-4000-8000-000000000023";
const uuid = () => randomUUID();

test("query validation rejects malformed or unbounded parameters", async () => {
  let connections = 0;
  const pool = { connect: async () => { connections++; throw new Error("unexpected DB access"); } };
  const verify = async () => staff;
  for (const query of ["q=x&q=y", "remarks=x&remarks=y", `remarks=${"x".repeat(501)}`, "unknown=x", "excludeCompleted=false", "remarksOptions=false", "excludeCompleted=true&excludeCompleted=true", "status=held", "status=pending&status=held", "status=expired", "status=pending&status=rejected&status=confirmed&status=completed&status=cancelled&status=refunded&status=pending", "archived=true", "archived=false", "archived=all", "archived=include", "page=1001", "limit=0", "from=2026-02-30", "from=2026-01-02&to=2026-01-01"]) {
    await assert.rejects(searchEthnBookings(pool as never, verify, new URLSearchParams(query)), /INVALID_INPUT/);
  }
  assert.equal(connections, 0);
});

test("remarks filter uses exact match and returns projected options and rows", async () => {
  const queries: { sql: string; values: unknown[] }[] = [];
  const row = { id: uuid(), guest_name: "Alex", status: "confirmed", operating_date: "2026-12-01", created_at: new Date("2026-12-01T00:00:00Z"), total: "200.00", item_count: 1, tracking_code: "ABC", guest_email: null, guest_phone: null, remarks: "Court reserved for a yoga session", can_approve: false, can_refund: false };
  const authClient = { query: async () => ({ rows: [{ role: "owner" }] }), release() {} };
  const client = { async query(sql: string, values: unknown[] = []) { queries.push({ sql, values }); if (sql.startsWith("BEGIN") || sql === "COMMIT") return { rows: [] }; if (sql.includes("count(*)::int AS total")) return { rows: [{ total: 1 }] }; if (sql.includes("SELECT DISTINCT b.remarks")) return { rows: [{ remarks: row.remarks }] }; if (sql.includes("ORDER BY b.created_at")) return { rows: [row] }; if (sql.includes("FROM ethn.booking_items i JOIN")) return { rows: [] }; throw new Error(`unexpected query: ${sql}`); }, release() {} };
  let connects = 0;
  const result = await searchEthnBookings({ connect: async () => connects++ === 0 ? authClient : client } as never, async () => owner, new URLSearchParams({ remarks: row.remarks, remarksOptions: "true" }));
  assert.equal(result.rows[0].remarks, row.remarks);
  assert.deepEqual(result.remarksOptions, [row.remarks]);
  const count = queries.find(query => query.sql.includes("count(*)::int AS total"));
  assert.match(count?.sql ?? "", /b\.remarks = \$1/);
  assert.deepEqual(count?.values, [row.remarks]);
});

test("restricted staff dashboard and booking reads on disposable ETHN database", { skip: !url || !adminUrl }, async () => {
  const pool = new Pool({ connectionString: url }), admin = new Pool({ connectionString: adminUrl });
  const day = manilaDateStr(new Date(Date.now() - 7 * 60 * 60_000));
  const past = new Date(Date.now() - 30 * 60_000).toISOString(), future = new Date(Date.now() + 24 * 60 * 60_000).toISOString();
  let hour = 0;
  const nextStart = () => new Date(Date.parse(past) - 2 * 3_600_000 + hour++ * 3_600_000).toISOString();
  const booking = async (status: string, fields: Record<string, unknown> = {}) => {
    const id = uuid();
    await admin.query(`INSERT INTO ethn.bookings(id, owner_hash, operating_date, status, expires_at, total, guest_name, guest_email, guest_phone, tracking_code, tracking_hash, settings_version, created_at)
      VALUES($1,'OWNER_HASH_SECRET',$2,$3,clock_timestamp()+interval '1 hour',100,'Percent % Guest','p@example.test','09170000000',$4,$5,1,clock_timestamp())`, [id, day, status, `TC${id.replaceAll("-", "").slice(0, 10)}`, `TRACKING_HASH_SECRET_${id}`]);
    const item = uuid(), start = fields.start ?? nextStart();
    await admin.query(`INSERT INTO ethn.booking_items(id,booking_id,court_id,starts_at,ends_at,hourly_rate,duration_minutes,amount,interval_minutes,minimum_minutes) VALUES($1,$2,1,$3,$4,100,60,100,30,30)`, [item, id, start, new Date(Date.parse(String(start)) + 3600000).toISOString()]);
    if (status === "pending" || status === "confirmed" || status === "expired") await admin.query("INSERT INTO ethn.court_allocations(id,item_id,court_id,starts_at,ends_at,state,expires_at) VALUES($1,$2,1,$3,$4,$5,NULL)", [uuid(), item, start, new Date(Date.parse(String(start)) + 3600000).toISOString(), status]);
    return id;
  };
  try {
    await admin.query("INSERT INTO ethn.staff_access(user_id,role,enabled) VALUES($1,'owner',true),($2,'owner',true),($3,'staff',false)", [owner, staff, disabled]);
    const futurePending = await booking("pending", { start: future });
    const overduePending = await booking("pending");
    const confirmed = await booking("confirmed"); const completed = await booking("completed");
    const expired = await booking("expired");
    const held = await booking("held"), staleHold = await booking("held");
    await admin.query("UPDATE ethn.bookings SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1", [staleHold]);
    const rejected = await booking("rejected");
    await admin.query(`INSERT INTO ethn.payments(id,booking_id,method,status,claimed_amount,claimed_reference,created_at) VALUES($1,$2,'gcash','exception',100,'R-1',clock_timestamp())`, [uuid(), overduePending]);
    await admin.query("UPDATE ethn.payments SET reviewed_at=clock_timestamp(),reviewed_by=$1,review_reason='late review' WHERE booking_id=$2", [owner, overduePending]);

    for (const auth of [null, disabled, "00000000-0000-4000-8000-000000000099"]) await assert.rejects(ethnDashboard(pool, async () => auth), /UNAUTHENTICATED|FORBIDDEN/);
    await admin.query(`INSERT INTO ethn.payments(id,booking_id,method,merchant_snapshot,status,collected_amount,received_at,verified_at,verified_by)
      VALUES($1,$2,'cash','Cash','accepted',100,$5,$5,$6),($3,$4,'cash','Cash','accepted',100,$5,clock_timestamp(),$6)`, [uuid(), confirmed, uuid(), completed, past, owner]);
    const dashboard = await ethnDashboard(pool, async () => owner);
    assert.deepEqual(dashboard.counts, { confirmed: 1, completed: 1 });
    assert.deepEqual(dashboard.pendingReview, { today: 2, total: 2, pastStart: 1 });
    assert.deepEqual(dashboard.recentBookings.map(row => row.id), [completed, confirmed]);
    assert.equal(dashboard.recentBookings[1].approvedAt, past);
    assert.ok(dashboard.operatingDate === day || dashboard.operatingDate === new Date(Date.now() - 86400000).toISOString().slice(0, 10));
    assert.ok(!JSON.stringify(dashboard).includes("OWNER_HASH_SECRET"));

    const all = await searchEthnBookings(pool, async () => staff, new URLSearchParams());
    assert.equal(all.total, 5);
    const confirmedRows = await searchEthnBookings(pool, async () => staff, new URLSearchParams("status=confirmed"));
    assert.deepEqual(confirmedRows.rows.map(row => [row.status, row.canRefund]).sort(), [["completed", false], ["confirmed", false]]);
    const visible = await searchEthnBookings(pool, async () => staff, new URLSearchParams("excludeCompleted=true&limit=1"));
    assert.equal(visible.total, all.total - 1);
    const visibleConfirmed = await searchEthnBookings(pool, async () => staff, new URLSearchParams("status=confirmed&excludeCompleted=true"));
    assert.deepEqual(visibleConfirmed.rows.map(row => row.id), [confirmed]);
    await admin.query("UPDATE ethn.staff_access SET enabled=false WHERE user_id=$1", [staff]);
    await assert.rejects(searchEthnBookings(pool, async () => staff, new URLSearchParams(`q=${confirmed}`)), /FORBIDDEN/);
    await admin.query("UPDATE ethn.staff_access SET enabled=true WHERE user_id=$1", [staff]);
    assert.ok(all.rows.every(row => !["held", "expired"].includes(row.status)));
    for (const id of [held, staleHold, expired]) {
      const hidden = await searchEthnBookings(pool, async () => staff, new URLSearchParams(`q=${id}`));
      assert.equal(hidden.total, 0);
      assert.deepEqual(hidden.rows, []);
      assert.equal(await ethnBookingDetail(pool, async () => staff, id), null);
    }

    const matching = await searchEthnBookings(pool, async () => staff, new URLSearchParams(`q=%25%20Guest&status=rejected&from=${day}&to=${day}&page=1&limit=1`));
    assert.equal(matching.total, 1); assert.equal(matching.rows[0].id, rejected);
    const tracking = await searchEthnBookings(pool, async () => staff, new URLSearchParams(`q=TC${rejected.replaceAll("-", "").slice(0, 10)}`));
    assert.equal(tracking.total, 1);
    assert.equal(tracking.rows[0].trackingCode, `TC${rejected.replaceAll("-", "").slice(0, 10)}`);
    assert.deepEqual(tracking.rows[0].courtNames, ["Court 1"]);
    assert.equal(tracking.rows[0].guestEmail, "p@example.test");
    assert.equal(tracking.rows[0].guestPhone, "09170000000");
    assert.equal(tracking.rows[0].slotCount, 2);
    assert.deepEqual(tracking.rows[0].playTimes[0].courts, ["Court 1"]);
    assert.ok(!JSON.stringify(tracking).includes("TRACKING_HASH_SECRET"));
    const page = await searchEthnBookings(pool, async () => staff, new URLSearchParams("status=pending&limit=1&page=2"));
    assert.equal(page.rows.length, 1); assert.equal(page.total, 2);

    await admin.query("UPDATE ethn.bookings SET archived_at=clock_timestamp(), archived_by=$2 WHERE id=ANY($1::uuid[])", [[rejected, expired, completed], owner]);
    const query = "status=pending&status=rejected";
    const current = await searchEthnBookings(pool, async () => staff, new URLSearchParams(query));
    assert.equal(current.total, 2);
    assert.ok(current.rows.every(row => row.status === "pending"));
    assert.equal((await searchEthnBookings(pool, async () => staff, new URLSearchParams(`q=${completed}`))).total, 0);
    assert.equal(await ethnBookingDetail(pool, async () => staff, completed), null);

    const detail = await ethnBookingDetail(pool, async () => staff, overduePending);
    assert.ok(detail);
    assert.equal(detail.items[0].durationMinutes, 60);
    assert.equal(detail.items[0].intervalMinutes, 30);
    assert.equal(detail.items[0].isExtension, false);
    assert.equal(detail.paymentMethod, "GCash");
    assert.equal(detail.payments[0].claimedAmount, "100.00");
    const reviewedAt = detail.payments[0].reviewedAt;
    assert.ok(typeof reviewedAt === "string");
    assert.equal(reviewedAt, new Date(reviewedAt).toISOString());
    assert.deepEqual(Object.keys(detail.payments[0]).sort(), ["acceptedReference", "claimedAmount", "claimedReference", "collectedAmount", "id", "method", "proofAvailable", "receivedAt", "reviewReason", "reviewedAt", "status", "verifiedAt"].sort());
    assert.equal(detail.payments[0].proofAvailable, false);
    assert.ok(!JSON.stringify(detail).includes("OWNER_HASH_SECRET"));
    assert.ok(!JSON.stringify(detail).includes("TRACKING_HASH_SECRET_"));
    assert.equal(await ethnBookingDetail(pool, async () => staff, uuid()), null);
    await assert.rejects(ethnBookingDetail(pool, async () => staff, "invalid"), /INVALID_INPUT/);
    assert.equal((await admin.query("SELECT status FROM ethn.bookings WHERE id=$1", [futurePending])).rows[0].status, "pending");
    const refundable = await booking("confirmed", { start: new Date(Date.parse(future) + 7_200_000).toISOString() });
    await admin.query(`INSERT INTO ethn.payments(id,booking_id,method,merchant_snapshot,status,collected_amount,received_at,verified_at,verified_by)
      VALUES($1,$2,'cash','Cash','accepted',100,$3,$3,$4)`, [uuid(), refundable, past, owner]);
    const refundFilter = new URLSearchParams({ q: refundable });
    assert.equal((await searchEthnBookings(pool, async () => owner, refundFilter)).rows[0].canRefund, true);
    assert.equal((await ethnBookingDetail(pool, async () => owner, refundable))?.canRefund, true);

  } finally { await pool.end(); await admin.end(); }
});
