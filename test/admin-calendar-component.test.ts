import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";
import * as range from "../src/app/admin/calendar/calendar-range.ts";

const require = createRequire(import.meta.url);
const day = (date: string): range.Calendar => ({ date, serverNow: "2027-01-01T00:00:00Z", window: { startsAt: `${date}T00:00:00Z`, endsAt: `${date}T23:00:00Z` }, courts: [] });

// Run the actual component and its effect dependencies; visual children are inert.
function mount(props: Record<string, unknown>) {
  const slots: any[] = []; let cursor = 0, dirty = false;
  let effects: (() => void)[] = [], tree: any;
  const hooks = {
    useState(initial: any) {
      const i = cursor++;
      if (!(i in slots)) slots[i] = typeof initial === "function" ? initial() : initial;
      return [slots[i], (value: any) => { slots[i] = typeof value === "function" ? value(slots[i]) : value; dirty = true; }];
    },
    useRef(initial: any) { const i = cursor++; return slots[i] ??= { current: initial }; },
    useEffect(fn: () => void | (() => void), deps: unknown[]) {
      const i = cursor++, previous = slots[i];
      if (!previous || deps.some((dep, index) => !Object.is(dep, previous.deps[index]))) {
        slots[i] = { deps, cleanup: previous?.cleanup };
        effects.push(() => { slots[i].cleanup?.(); slots[i].cleanup = fn(); });
      }
    },
  };
  const source = readFileSync(new URL("../src/app/admin/calendar/calendar-layout.tsx", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS } });
  const exports: any = {};
  const stub = () => null;
  new Function("require", "exports", outputText)((name: string) => {
    if (name === "react") return hooks;
    if (name === "react/jsx-runtime") return require(name);
    if (name === "./calendar-range") return range;
    if (name.endsWith("booking-status")) return { bookingStatusStyle: () => ({ className: "" }) };
    return new Proxy({}, { get: () => stub });
  }, exports);
  function render(next = props) {
    props = next; cursor = 0; dirty = false;
    tree = exports.default(props);
    const pending = effects; effects = []; pending.forEach(effect => effect());
  }
  async function settle() {
    for (let i = 0; i < 40; i++) { await Promise.resolve(); if (dirty) render(); }
    return tree;
  }
  render();
  return { render, settle, props: () => props, dispose: () => slots.forEach(slot => slot?.cleanup?.()) };
}
function nodes(tree: any): any[] {
  if (Array.isArray(tree)) return tree.flatMap(nodes);
  if (!tree || typeof tree !== "object") return [];
  return [tree, ...nodes(tree.props?.children)];
}

test("calendar component keeps same-week navigation independent and refreshes mutations", async t => {
  const calls: string[] = [];
  let fail = false;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const date = new URL(url, "http://localhost").searchParams.get("date")!;
    calls.push(date);
    return { ok: !fail, json: async () => day(date) } as Response;
  });
  const component = mount({ date: "2027-01-01", today: "2027-01-01", revision: 0, selectedDay: day("2027-01-01"), busy: false });
  t.after(component.dispose);
  await component.settle();
  assert.equal(calls.length, 6, "initial range reuses selected day");
  component.render({ ...component.props(), date: "2027-01-02", selectedDay: null });
  await component.settle();
  component.render({ ...component.props(), selectedDay: day("2027-01-02") });
  await component.settle();
  assert.equal(calls.length, 6, "parent response must not reload unchanged week");

  component.render({ ...component.props(), date: "2027-01-09", selectedDay: null });
  let tree = await component.settle();
  assert.equal(calls.length, 13, "new week loads without waiting for parent");
  assert.ok(!nodes(tree).some(node => node.props?.label === "Loading calendar"));
  component.render({ ...component.props(), selectedDay: day("2027-01-09") });
  await component.settle();
  assert.equal(calls.length, 13, "late parent success must not restart range");

  component.render({ ...component.props(), revision: 1 });
  await component.settle();
  assert.equal(calls.length, 20, "refresh cannot reuse previous parent response");
  fail = true;
  component.render({ ...component.props(), revision: 2, selectedDay: null });
  tree = await component.settle();
  assert.equal(calls.length, 27, "mutation refresh reads every day, not old seed");
  assert.ok(!nodes(tree).some(node => node.props?.label === "Loading calendar"));
  assert.ok(nodes(tree).some(node => node.props?.role === "alert"), "failed dates show terminal error");
  assert.ok(!nodes(tree).some(node => node.props?.message?.startsWith("Nothing scheduled")));
});
