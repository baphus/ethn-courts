import test from "node:test";
import assert from "node:assert/strict";
import { Client, Pool } from "pg";
import { dismissInboxNotification, getSidebarCounts, listInbox, markAllInboxRead, markInboxRead, restoreInboxNotification } from "../src/lib/admin/ethn-notifications";
import { lockBookingAlertOwners, recordNewBookingAlerts } from "../src/lib/booking/ethn-booking-alerts";

test("sidebar counts and bulk read reject unauthenticated requests without a database connection", async () => {
  const pool = { connect: async () => assert.fail("must authenticate before accessing the database") };
  await assert.rejects(getSidebarCounts(pool, async () => null), /UNAUTHENTICATED/);
  await assert.rejects(listInbox(pool, async () => null), /UNAUTHENTICATED/);
  await assert.rejects(markAllInboxRead(pool, async () => null), /UNAUTHENTICATED/);
  await assert.rejects(dismissInboxNotification(pool, async () => null, "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"), /UNAUTHENTICATED/);
});

test("sidebar summary returns all unread counts for the verified recipient", async () => {
  const recipient = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const unreadSummary = [{ label: "Bookings cancelled", count: 1 }, { label: "New bookings to review", count: 51 }];
  const pool = { connect: async () => ({ release() {}, async query(sql: string, params: string[]) {
    assert.deepEqual(params, [recipient]);
    if (sql.includes("FROM ethn.staff_access")) return { rows: [{ role: "owner" }] };
    assert.match(sql, /recipient=\$1 AND link <> '\/admin\/exceptions'/);
    assert.ok(sql.includes("split_part(event_key, ':', 1) <> 'booking_confirmed'"));
    assert.ok(sql.includes("WHEN 'proof_submitted' THEN 'New bookings to review'"));
    assert.match(sql, /FROM inbox WHERE read_at IS NULL/);
    assert.match(sql, /dismissed_at IS NULL/);
    assert.match(sql, /dismissed_at IS NOT NULL\) AS "archivedNotifications"/);
    assert.match(sql, /\(SELECT count\(\*\) FROM inbox\) AS "totalNotifications"/);
    assert.match(sql, /GROUP BY label/);
    assert.doesNotMatch(sql, /\bLIMIT\b/i);
    return { rows: [{ pendingBookings: "1", totalNotifications: "60", archivedNotifications: "3", unreadSummary }] };
  } }) };
  assert.deepEqual(await getSidebarCounts(pool as never, async () => recipient), { pendingBookings: 1, totalNotifications: 60, archivedNotifications: 3, unreadNotifications: 52, unreadSummary });
});

test("inbox shows current submission wording for existing booking alerts", async () => {
  const recipient = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const pool = { connect: async () => ({ release() {}, async query(sql: string) {
    if (sql.includes("FROM ethn.staff_access")) return { rows: [{ role: "owner" }] };
    assert.ok(sql.includes("split_part(event_key, ':', 1) <> 'booking_confirmed'"));
    return { rows: ["proof_submitted", "open_play_submitted", "refund_recorded"].map(kind => ({
      kind, title: "Stored title", body: "Stored body", created_at: new Date(0),
    })) };
  } }) };
  const rows = await listInbox(pool as never, async () => recipient);
  assert.deepEqual(rows.map(({ title, body }) => [title, body]), [
    ["New booking submitted", "A new booking is ready for review."],
    ["New booking submitted with Open Play", "A new booking is ready for review. Booking approval publishes the Open Play."],
    ["Stored title", "Stored body"],
  ]);
});

const url = process.env.ETHN_NOTIFICATIONS_TEST_DATABASE_URL;
test("persistent notifications isolate recipients, deduplicate booking alerts and persist read state", { skip: !url }, async () => {
  const admin = new Client({ connectionString: process.env.ETHN_NOTIFICATIONS_TEST_ADMIN_URL });
  const staff = new Pool({ connectionString: url });
  const connect = () => staff.connect();
  await admin.connect();
  const a = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", b = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", booking = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  try {
    await admin.query("INSERT INTO ethn.staff_access(user_id,role,enabled) VALUES($1,'owner',true),($2,'owner',true)", [a,b]);
    await admin.query("INSERT INTO ethn.bookings(id,owner_hash,operating_date,status,expires_at,total,settings_version,guest_name,guest_email,guest_phone) VALUES($1,'h',current_date,'pending',now()+interval '1 hour',10,1,'Test Guest','guest@example.test','09123456789')", [booking]);
    const verify = async () => a;
    const client = await staff.connect();
    try {
      await client.query("BEGIN");
      const owners = await lockBookingAlertOwners(client);
      await recordNewBookingAlerts(client, booking, owners);
      await recordNewBookingAlerts(client, booking, owners);
      await client.query("COMMIT");
    } finally { client.release(); }
    await admin.query("UPDATE ethn.notifications SET title='Payment proof submitted', body='Review payment proof for this booking.' WHERE recipient=$1 AND event_key=$2", [a, `proof_submitted:${booking}`]);
    await admin.query(`INSERT INTO ethn.notifications(id,recipient,event_key,title,body,link)
      VALUES(gen_random_uuid(),$1,$2,'Booking confirmed','This booking is confirmed.',$3)`, [a, `booking_confirmed:${booking}`, `/admin/bookings/${booking}`]);
    const rows = await listInbox({ connect }, verify);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].title, "New booking submitted");
    assert.equal(rows[0].body, "A new booking is ready for review.");
    assert.equal(rows[0].kind, "proof_submitted");
    assert.deepEqual(await getSidebarCounts({ connect }, verify), { pendingBookings: 1, totalNotifications: 1, archivedNotifications: 0, unreadNotifications: 1, unreadSummary: [{ label: "New bookings to review", count: 1 }] });
    assert.deepEqual(rows[0].booking, { customerName: "Test Guest", customerEmail: "guest@example.test", customerPhone: "09123456789", reference: booking, bookingDate: rows[0].booking?.bookingDate, paymentMethod: null, bookingTotal: "10.00", slots: [], amount: "10.00", amountKind: "booking_total" });
    assert.match(rows[0].booking!.bookingDate, /^\d{4}-\d{2}-\d{2}$/);
    const { rows: emails } = await admin.query("SELECT payload FROM ethn.email_outbox WHERE booking_id=$1 AND kind='booking_owner_alert' ORDER BY payload->>'ownerId'", [booking]);
    assert.deepEqual(emails, []);
    const grants = await admin.query(`SELECT privilege_type, column_name FROM information_schema.column_privileges WHERE table_schema='ethn' AND table_name='notifications' AND grantee='ethn_checkout'`);
    assert.deepEqual(grants.rows.map(r => `${r.privilege_type}:${r.column_name}`).sort(), ["INSERT:body", "INSERT:event_key", "INSERT:id", "INSERT:link", "INSERT:recipient", "INSERT:title", "SELECT:body", "SELECT:created_at", "SELECT:dismissed_at", "UPDATE:dismissed_at", "SELECT:event_key", "SELECT:id", "SELECT:link", "SELECT:read_at", "SELECT:recipient", "SELECT:title", "UPDATE:read_at"].sort());
    assert.equal(rows.some(r => /owner_hash|trackingToken|guest_email|guest_phone|proof_id/i.test(JSON.stringify(r))), false);
    const id = rows[0].id;
    const firstRead = await markInboxRead({ connect }, verify, id);
    assert.ok(firstRead);
    assert.equal((await markInboxRead({ connect }, verify, id))!.id, id);
    assert.equal((await listInbox({ connect }, verify, true)).length, 0);
    assert.equal(await markInboxRead({ connect }, async () => b, id), null);
    await admin.query("INSERT INTO ethn.bookings(id,owner_hash,operating_date,status,expires_at,total,settings_version) VALUES(gen_random_uuid(),'held',current_date,'held',now()+interval '1 hour',10,1)");
    await admin.query(`INSERT INTO ethn.notifications(id,recipient,event_key,title,body,link)
      SELECT gen_random_uuid(),$1,'extra:' || n,'Test','Test',$2 FROM generate_series(1,51) AS n`, [a, `/admin/bookings/${booking}`]);
    assert.equal((await listInbox({ connect }, verify, true)).length, 50);
    assert.deepEqual(await getSidebarCounts({ connect }, verify), { pendingBookings: 1, totalNotifications: 52, archivedNotifications: 0, unreadNotifications: 51, unreadSummary: [{ label: "Other updates", count: 51 }] });
    const other = await getSidebarCounts({ connect }, async () => b);
    assert.ok(other.unreadNotifications > 0);
    const unreadId = (await listInbox({ connect }, verify, true))[0].id;
    assert.equal(await dismissInboxNotification({ connect }, async () => b, unreadId), false);
    assert.equal(await dismissInboxNotification({ connect }, verify, unreadId), true);
    assert.equal(await dismissInboxNotification({ connect }, verify, unreadId), false);
    assert.equal(await markInboxRead({ connect }, verify, unreadId), null);
    assert.equal((await getSidebarCounts({ connect }, verify)).unreadNotifications, 50);
    assert.ok(!(await listInbox({ connect }, verify)).some(item => item.id === unreadId));
    const archived = await listInbox({ connect }, verify, false, true);
    assert.equal(archived.length, 1);
    assert.equal(archived[0].id, unreadId);
    assert.equal(archived[0].readAt, null);
    assert.equal(await restoreInboxNotification({ connect }, async () => b, unreadId), false);
    assert.equal(await restoreInboxNotification({ connect }, verify, unreadId), true);
    assert.equal((await listInbox({ connect }, verify, true)).some(item => item.id === unreadId), true);
    assert.equal(await dismissInboxNotification({ connect }, verify, unreadId), true);
    assert.deepEqual(await markAllInboxRead({ connect }, verify), { markedRead: 50 });
    assert.deepEqual(await markAllInboxRead({ connect }, verify), { markedRead: 0 });
    assert.deepEqual(await getSidebarCounts({ connect }, verify), { pendingBookings: 1, totalNotifications: 51, archivedNotifications: 1, unreadNotifications: 0, unreadSummary: [] });
    assert.deepEqual(await getSidebarCounts({ connect }, async () => b), other);
    assert.deepEqual(await listInbox({ connect }, verify, true), []);
    assert.equal((await admin.query("SELECT read_at FROM ethn.notifications WHERE recipient=$1 AND event_key='exception:retired'", [a])).rows[0].read_at, null);
    assert.deepEqual(await markInboxRead({ connect }, verify, id), firstRead);
    await admin.query("UPDATE ethn.staff_access SET enabled=false WHERE user_id=$1", [a]);
    await assert.rejects(getSidebarCounts({ connect }, verify), /FORBIDDEN/);
    await assert.rejects(markAllInboxRead({ connect }, verify), /FORBIDDEN/);
    await assert.rejects(listInbox({ connect }, verify), /FORBIDDEN/);
  } finally { await staff.end(); await admin.end(); }
});


test("archive listing and restore preserve read status and recipient boundaries", async () => {
  const recipient = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const id = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const statements: string[] = [];
  const pool = { connect: async () => ({ release() {}, async query(sql: string, params: unknown[]) {
    if (sql.includes("FROM ethn.staff_access")) return { rows: [{ role: "owner" }] };
    statements.push(sql);
    assert.match(sql, /recipient=\$1/);
    if (sql.includes("WITH inbox")) {
      assert.deepEqual(params, [recipient, false, 50, true]);
      assert.match(sql, /\(dismissed_at IS NOT NULL\)=\$4::boolean/);
      return { rows: [] };
    }
    assert.deepEqual(params, [recipient, id]);
    assert.doesNotMatch(sql, /SET read_at|DELETE FROM/);
    return { rowCount: 1 };
  } }) };
  assert.deepEqual(await listInbox(pool as never, async () => recipient, false, true), []);
  assert.equal(await dismissInboxNotification(pool as never, async () => recipient, id), true);
  assert.match(statements[1], /SET dismissed_at=statement_timestamp\(\)/);
  assert.equal(await restoreInboxNotification(pool as never, async () => recipient, id), true);
  assert.match(statements[2], /SET dismissed_at=NULL/);
  assert.match(statements[2], /dismissed_at IS NOT NULL AND id=\$2/);
  await assert.rejects(restoreInboxNotification(pool as never, async () => recipient, "invalid"), /INVALID_INPUT/);
  await assert.rejects(restoreInboxNotification(pool as never, async () => null, id), /UNAUTHENTICATED/);
});
