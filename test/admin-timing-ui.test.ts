import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clockValue, clockLabel, durationLabel } from "../src/app/admin/timing/timing-display";

test("booking settings show hours and clock times without changing minute precision", () => {
  for (const [minutes, input, label] of [[0, "00:00", "12:00 AM"], [420, "07:00", "7:00 AM"], [720, "12:00", "12:00 PM"], [1439, "23:59", "11:59 PM"]] as const) {
    assert.equal(clockValue(minutes), input);
    assert.equal(clockLabel(minutes), label);
  }
  assert.equal(clockValue(NaN), "");
  assert.equal(durationLabel(30), "30 minutes");
  assert.equal(durationLabel(60), "1 hour");
  assert.equal(durationLabel(120), "2 hours");
});

test("timing editor saves hourly steps and uses hours and native clock input", () => {
  const source = readFileSync(new URL("../src/app/admin/timing/timing-editor.tsx", import.meta.url), "utf8");
  assert.match(source, /body:JSON\.stringify\(\{\.\.\.data,intervalMinutes:60\}\)/);
  assert.match(source, /name="minimumHours" type="number" min=\{1\} max=\{24\} step=\{1\}/);
  assert.match(source, /minimumMinutes:Number\(e\.target\.value\)\*60/);
  assert.match(source, /type="time" step=\{60\} required aria-describedby="booking-day-help"/);
  assert.doesNotMatch(source, /minutes after midnight|Booking interval|Day anchor/);
});
