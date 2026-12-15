import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/components/booking/ethn-booking.tsx", import.meta.url), "utf8");

test("checkout survives reload, tab close and payment-app detours through localStorage", () => {
  assert.match(source, /const PROGRESS = "ethn-checkout-progress-v1"/);
  assert.match(source, /get: \(key: string\) => localStorage\.getItem\(key\) \?\? sessionStorage\.getItem\(key\)/);
  assert.match(source, /set: \(key: string, value: string\) => localStorage\.setItem\(key, value\)/);
  assert.match(source, /const save = \(next: Draft\) => \{ setDraft\(next\); store\.set\(STORAGE, JSON\.stringify\(next\)\); \}/);
  assert.equal((source.match(/sessionStorage\.(setItem|getItem|removeItem)/g) ?? []).length, 5, "draft storage and the tab-scoped receipt are the only sessionStorage users");
});

test("details entered before the hold are restored after reload", () => {
  const update = source.slice(source.indexOf("function updateProgress"), source.indexOf("const load = useCallback"));
  assert.match(update, /store\.set\(PROGRESS, JSON\.stringify\(next\)\);\s*if \(draft\) save\(\{ \.\.\.draft, progress: next \}\)/);
  assert.match(source, /const pending = bookingPage && !restoredDraft \? store\.get\(PROGRESS\) : null;/);
  assert.match(source, /if \(pending\) setProgress\(\{ \.\.\.emptyProgress, \.\.\.JSON\.parse\(pending\) as Progress \}\)/);
});

test("restore and landing recovery share the resumable-checkout rule", () => {
  assert.match(source, /import \{ resumableCheckout \} from "@\/lib\/booking\/checkout-draft";/);
  assert.match(source, /const value = resumableCheckout\(JSON\.parse\(stored\) as Draft\);\s*if \(value && validDate\(value\.date!\)\)/);
  assert.match(source, /\) \{[\s\S]{0,160}\} else store\.remove\(STORAGE\);/);
});

test("reopening the site on the landing page returns to the held payment step", () => {
  const effect = source.slice(source.indexOf("A customer who reopens the site"), source.indexOf("async function changeDate"));
  assert.match(effect, /if \(bookingPage\) return;/);
  assert.match(effect, /const draft = resumableCheckout\(JSON\.parse\(store\.get\(STORAGE\) \?\? "null"\) as Draft \| null\); if \(draft && validDate\(draft\.date!\)\) window\.location\.replace\("\/book"\);/);
});
