import test from "node:test";
import assert from "node:assert/strict";
import { Pool } from "pg";
import { randomUUID } from "node:crypto";
import { createOpenPlay, editOpenPlay, listPublicOpenPlays, listStaffOpenPlays, removeOpenPlay } from "../src/lib/admin/ethn-open-plays";

const inputForValidation = { courtIds: ["1"], title: "Open play", description: "", fee: "0", startsAt: "2030-01-01T10:00:00.000Z", endsAt: "2030-01-01T11:00:00.000Z" };

test("Open Play host rejects malformed values before accessing the database", async () => {
  const pool = { connect: async () => { throw new Error("unexpected database access"); } };
  for (const host of [null, 1, "x".repeat(101), "Test\0Host"]) {
    await assert.rejects(createOpenPlay(pool, async () => null, { ...inputForValidation, host }), /INVALID_INPUT/);
  }
});

test("only the staff listing selects and returns venue host names", async () => {
  const startsAt = new Date(inputForValidation.startsAt), endsAt = new Date(inputForValidation.endsAt);
  const shared = { title: "Session", description: "", starts_at: startsAt, ends_at: endsAt, court_names: ["Court 1"], court_ids: ["1"], host: "Private host" };
  const queries: string[] = [];
  const client = {
    query: async (sql: string) => {
      queries.push(sql);
      return { rows: sql.includes("FROM ethn.open_plays")
        ? [{ ...shared, id: "venue", informational_fee: "0.00", version: 1 }]
        : [{ ...shared, id: "customer", hidden: false }] };
    },
    release() {},
  };
  const pool = { connect: async () => client as unknown as import("pg").PoolClient };
  for (const window of ["all", "current", "schedule"] as const) {
    const events = await listPublicOpenPlays(pool, window);
    assert.ok(events.every(event => !Object.hasOwn(event, "host")));
  }
  assert.ok(queries.every(sql => !sql.includes("p.host")));
  const staff = await listStaffOpenPlays(pool);
  assert.equal(staff.find(event => event.id === "venue")?.host, "Private host");
  assert.ok(!Object.hasOwn(staff.find(event => event.id === "customer")!, "host"));
  assert.ok(queries.at(-2)?.includes("p.host"));
});

test("venue create and edit span adjacent windows but reject gaps", async () => {
  let gap = false;
  const actor = "00000000-0000-4000-8000-000000000091";
  const client = { query: async (sql: string) => {
    if (sql.includes("FROM ethn.staff_access")) return { rows: [{ user_id: actor }] };
    if (sql.includes("FROM ethn.settings")) return { rows: [{ anchor_minutes: 420, horizon_days: 3650 }] };
    if (sql.includes("FROM ethn.courts")) return { rows: [{ id: "1", active: true }] };
    if (sql.includes("FROM ethn.court_hours")) return { rows: [
      { court_id: "1", weekday: 2, opens: "07:00", closes: "19:00", hourly_rate: null },
      { court_id: "1", weekday: 2, opens: gap ? "19:30" : "19:00", closes: "03:00", hourly_rate: "250.00" },
    ] };
    if (sql.includes("clock_timestamp() now")) return { rows: [{ now: new Date("2029-12-01T00:00:00Z") }] };
    if (sql.includes("SELECT version FROM ethn.open_plays")) return { rows: [{ version: 1 }] };
    if (sql.includes("RETURNING host")) return { rows: [{ host: null }] };
    return { rows: [] };
  }, release() {} };
  const pool = { connect: async () => client as unknown as import("pg").PoolClient };
  const input = { ...inputForValidation, startsAt: "2030-01-01T10:00:00.000Z", endsAt: "2030-01-01T12:00:00.000Z" };
  const created = await createOpenPlay(pool, async () => actor, input);
  assert.equal(created.startsAt, input.startsAt);
  assert.equal((await editOpenPlay(pool, async () => actor, created.id, { ...input, expectedVersion: 1 })).version, 2);
  gap = true;
  await assert.rejects(createOpenPlay(pool, async () => actor, input), /CLOSED/);
});

const url=process.env.ETHN_OPEN_PLAYS_TEST_DATABASE_URL;
test("open plays atomically allocate multiple courts and expose only public event data",{skip:!url},async()=>{
  const pool=new Pool({connectionString:url}),admin=new Pool({connectionString:process.env.ETHN_OPEN_PLAYS_TEST_ADMIN_URL});
  const owner="00000000-0000-4000-8000-000000000091",staff="00000000-0000-4000-8000-000000000092";
  const start=new Date(Date.now()+2*86400000);start.setUTCHours(10,0,0,0);const end=new Date(start.getTime()+3600000);
  const input={courtIds:["1","2"],title:"Open play",description:"Community play",fee:"0.00",startsAt:start.toISOString(),endsAt:end.toISOString()};
  try {
    await admin.query("INSERT INTO ethn.staff_access(user_id,role,enabled) VALUES($1,'owner',true),($2,'owner',true)",[owner,staff]);
    await admin.query("UPDATE ethn.staff_access SET enabled=false WHERE user_id=$1",[staff]);
    await assert.rejects(createOpenPlay(pool,async()=>staff,input),/FORBIDDEN/);
    await admin.query("UPDATE ethn.staff_access SET enabled=true WHERE user_id=$1",[staff]);
    for(const bad of [{...input,courtIds:[]},{...input,fee:"-1"},{...input,startsAt:"invalid"},{...input,extra:true}]) await assert.rejects(createOpenPlay(pool,async()=>owner,bad),/INVALID_INPUT/);
    const created=await createOpenPlay(pool,async()=>owner,{...input,host:"  Venue club  "});assert.equal(created.fee,"0.00");
    assert.equal(created.host,"Venue club");
    assert.equal((await listStaffOpenPlays(pool)).find(e=>e.id===created.id)?.host,"Venue club");
    const events=await listPublicOpenPlays(pool);assert.ok(events.some(e=>e.id===created.id));assert.deepEqual(Object.keys(events.find(e=>e.id===created.id)!).sort(),["courtIds","courtNames","description","endsAt","fee","id","startsAt","title","version"]);
    await admin.query("UPDATE ethn.open_plays SET starts_at=clock_timestamp()-interval '2 hours',ends_at=clock_timestamp()-interval '1 hour' WHERE id=$1",[created.id]);
    assert.ok((await listPublicOpenPlays(pool)).some(e=>e.id===created.id));
    assert.equal((await admin.query("SELECT count(*)::int n FROM ethn.court_allocations WHERE block_id IN (SELECT id FROM ethn.court_blocks WHERE open_play_id=$1) AND state='confirmed'",[created.id])).rows[0].n,2);
    assert.deepEqual(events.find(e=>e.id===created.id)!.courtIds,["1","2"]);assert.equal(events.find(e=>e.id===created.id)!.version,1);
    const edited=await editOpenPlay(pool,async()=>owner,created.id,{...input,title:"Edited open play",expectedVersion:1});assert.equal(edited.version,2);assert.equal(edited.host,"Venue club");
    assert.equal((await admin.query("SELECT count(*)::int n FROM ethn.court_allocations WHERE block_id IN (SELECT id FROM ethn.court_blocks WHERE open_play_id=$1) AND state='released'",[created.id])).rows[0].n,2);
    assert.equal((await editOpenPlay(pool,async()=>owner,created.id,{...input,host:" ",expectedVersion:2})).host,null);
    assert.equal((await listStaffOpenPlays(pool)).find(e=>e.id===created.id)?.host,null);
    await assert.rejects(editOpenPlay(pool,async()=>owner,created.id,{...input,expectedVersion:1}),/STALE_OPEN_PLAY/);
    const before=(await admin.query("SELECT title,version,host FROM ethn.open_plays WHERE id=$1",[created.id])).rows[0];
    const conflict=await admin.query("INSERT INTO ethn.bookings(id,owner_hash,operating_date,status,expires_at,total,settings_version) VALUES($1,'open-play-conflict','2026-11-21','confirmed',clock_timestamp(),0,1) RETURNING id",[randomUUID()]);
    const conflictStart=new Date(start.getTime()+2*3600000),conflictEnd=new Date(conflictStart.getTime()+3600000);
    await admin.query("INSERT INTO ethn.booking_items(id,booking_id,court_id,starts_at,ends_at,hourly_rate,duration_minutes,amount,interval_minutes,minimum_minutes) VALUES($1,$2,1,$3,$4,0,60,0,30,30)",[randomUUID(),conflict.rows[0].id,conflictStart,conflictEnd]);
    const bookingItem=(await admin.query("SELECT id FROM ethn.booking_items WHERE booking_id=$1",[conflict.rows[0].id])).rows[0].id;
    await admin.query("INSERT INTO ethn.court_allocations(id,item_id,court_id,starts_at,ends_at,state) VALUES($1,$2,1,$3,$4,'confirmed')",[randomUUID(),bookingItem,conflictStart,conflictEnd]);
    await assert.rejects(editOpenPlay(pool,async()=>owner,created.id,{...input,startsAt:conflictStart.toISOString(),endsAt:conflictEnd.toISOString(),title:"Should roll back",host:"Should roll back",expectedVersion:3}),/SLOT_TAKEN/);
    assert.deepEqual((await admin.query("SELECT title,version,host FROM ethn.open_plays WHERE id=$1",[created.id])).rows[0],before);
    assert.equal((await admin.query("SELECT count(*)::int n FROM ethn.court_allocations WHERE item_id=$1 AND state='confirmed'",[bookingItem])).rows[0].n,1);
    await admin.query("DELETE FROM ethn.court_allocations WHERE item_id=$1",[bookingItem]);await admin.query("DELETE FROM ethn.booking_items WHERE id=$1",[bookingItem]);await admin.query("DELETE FROM ethn.bookings WHERE id=$1",[conflict.rows[0].id]);
    await removeOpenPlay(pool,async()=>owner,created.id);await removeOpenPlay(pool,async()=>owner,created.id);
    assert.ok(!(await listPublicOpenPlays(pool)).some(e=>e.id===created.id));
    assert.equal((await admin.query("SELECT count(*)::int n FROM ethn.court_allocations WHERE block_id IN (SELECT id FROM ethn.court_blocks WHERE open_play_id=$1) AND state='released'",[created.id])).rows[0].n,6);
    const grants=(await pool.query("SELECT has_table_privilege(current_user,'ethn.open_plays','DELETE') d,has_column_privilege(current_user,'ethn.open_plays','created_by','SELECT') s,has_column_privilege(current_user,'ethn.open_plays','version','UPDATE') v")).rows[0];
    assert.equal(grants.d,false);assert.equal(grants.s,false);assert.equal(grants.v,true);
  } finally {
    await admin.query("DELETE FROM ethn.audit WHERE actor=$1",[owner]);
    await admin.query("DELETE FROM ethn.court_allocations WHERE block_id IN (SELECT id FROM ethn.court_blocks WHERE created_by=ANY($1::uuid[]))",[[owner,staff]]);
    await admin.query("DELETE FROM ethn.court_blocks WHERE created_by=ANY($1::uuid[])",[[owner,staff]]);
    await admin.query("DELETE FROM ethn.open_plays WHERE created_by=ANY($1::uuid[])",[[owner,staff]]);
    await admin.query("DELETE FROM ethn.staff_access WHERE user_id=$1",[staff]);
    await admin.query("DELETE FROM ethn.staff_access WHERE user_id=$1",[owner]);await pool.end();await admin.end();
  }
});
