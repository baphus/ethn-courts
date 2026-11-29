import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { loadingFrame } from "../src/components/ui/loading-motion";

test("shooting loader repeats in 1.4 seconds, with independent spin and curved trailing streaks", () => {
  assert.deepEqual(loadingFrame(420), loadingFrame(1820));
  assert.equal(loadingFrame(0).opacity, 0);
  const moving = loadingFrame(560);
  assert.ok(moving.x > 62 && moving.x < 272);
  assert.ok(moving.y > 48 && moving.y < 112);
  assert.equal(moving.rotation, (560 / 1584) ** 2 * (3 - 2 * (560 / 1584)) * 540);
  assert.equal(moving.trails.length, 3);
  for (const path of moving.trails) {
    assert.ok(path.startsWith("M") && path.endsWith(" Z"));
    assert.doesNotMatch(path, /NaN|Infinity/);
    const points = [...path.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(match => [Number(match[1]), Number(match[2])]);
    assert.ok(Math.max(...points.map(point => point[0])) < moving.x);
  }
  assert.equal(loadingFrame(1100).x, 272);
});

test("reduced motion stays visible and static without streaks", () => {
  const still = loadingFrame(0, true);
  assert.deepEqual(loadingFrame(900, true), still);
  assert.equal(still.opacity, 1);
  assert.equal(still.rotation, 0);
  assert.equal(still.trailOpacity, 0);
  assert.deepEqual(still.trails, []);
});

test("loader keeps exact logo ball outline, sizes and loading semantics", () => {
  const source = readFileSync("src/components/ui/loading-animation.tsx", "utf8");
  const logo = readFileSync("src/components/booking/ethn-hero-logo.tsx", "utf8");
  const outline = [...logo.matchAll(/<path[^>]*d=\{'([^']+)'\}/g)].at(-1)![1];
  assert.ok(source.includes(JSON.stringify(outline)));
  assert.ok(source.includes('role="status" aria-live="polite"'));
  assert.ok(source.includes('className="sr-only">{label}'));
  assert.ok(source.includes('compact: "size-5"'));
  assert.doesNotMatch(source, /<canvas|drawPickleball/);
});
