import { test } from "node:test";
import { strict as assert } from "node:assert";
import { ethnBackstopConfig } from "../src/lib/mail/ethn-backstop";
import { readFileSync } from "node:fs";
import ts from "typescript";

test("backstop processes more than five bookings with bounded selection and concurrency", async () => {
  const source = readFileSync(new URL("../src/lib/mail/ethn-backstop.ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
  const exports: Record<string, any> = {};
  let active = 0, peak = 0;
  const processed: string[] = [];
  let fail = false;
  new Function("require", "exports", outputText)((name: string) => {
    assert.equal(name, "./ethn-worker");
    return { drainEthnOutbox: async (_pool: unknown, _transport: unknown, config: { bookingId: string }) => {
      active++; peak = Math.max(peak, active);
      await Promise.resolve();
      processed.push(config.bookingId); active--;
      if (fail && config.bookingId === "0") throw new Error("transient failure");
      return { claimed: 2 };
    } };
  }, exports);
  const pool = { query: async (sql: string) => {
    const cap = Number(/LIMIT (\d+)/.exec(sql)?.[1]);
    assert.equal(cap, 25);
    return { rows: Array.from({ length: Math.min(30, cap) }, (_, i) => ({ booking_id: String(i) })) };
  } };
  assert.deepEqual(await exports.drainEthnBackstop(pool, {}, {}), { bookingsProcessed: 25, claimed: 50 });
  assert.equal(new Set(processed).size, 25);
  assert.ok(peak <= 5);
  processed.length = 0; fail = true;
  await assert.rejects(exports.drainEthnBackstop(pool, {}, {}), /OUTBOX_BATCH_UNAVAILABLE/);
  assert.equal(active, 0);
  assert.equal(processed.length, 5);
});

test("backstop requires opt-in, valid sender and HTTPS except on development loopback", () => {
  const local = { ETHN_MAIL_ENABLED: "1", ETHN_MAIL_FROM: "a@example.test", ETHN_APP_URL: "http://localhost:3000" };
  assert.equal(ethnBackstopConfig({ ...local, NODE_ENV: "production" }), null);
  assert.equal(ethnBackstopConfig({ ...local, NODE_ENV: "development", ETHN_APP_URL: "http://example.com" }), null);
  assert.deepEqual(ethnBackstopConfig({ ...local, NODE_ENV: "development" }), { from: "a@example.test", appUrl: "http://localhost:3000", allowLocalHttp: true });
  assert.equal(ethnBackstopConfig({}), null);
  assert.equal(ethnBackstopConfig({ ETHN_MAIL_ENABLED: "1", ETHN_MAIL_FROM: "bad", ETHN_APP_URL: "https://example.com" }), null);
  assert.equal(ethnBackstopConfig({ ETHN_MAIL_ENABLED: "1", ETHN_MAIL_FROM: "a@example.com", ETHN_APP_URL: "http://example.com" }), null);
  assert.deepEqual(ethnBackstopConfig({ ETHN_MAIL_ENABLED: "1", ETHN_MAIL_FROM: "a@example.com", ETHN_APP_URL: "https://example.com" }), { from: "a@example.com", appUrl: "https://example.com" });
});
