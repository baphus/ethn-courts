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
    for (let i = 0; i < 100; i++) { await Promise.resolve(); if (dirty) render(); }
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

function text(tree: any): string {
  if (Array.isArray(tree)) return tree.map(text).join("");
  return typeof tree === "object" && tree ? text(tree.props?.children) : typeof tree === "string" || typeof tree === "number" ? String(tree) : "";
}

test("month and week separate day navigation from booking details", async t => {
  const booking: range.Interval = { id: "slot", kind: "booking", state: "completed", bookingId: "booking-id", bookingTotal: "1200.00", guestName: "Private guest", blockId: null, reason: null, startsAt: "2027-01-01T08:00:00Z", endsAt: "2027-01-01T09:00:00Z" };
  const closure: range.Interval = { ...booking, id: "closure", kind: "maintenance", state: "confirmed", bookingId: null, reason: "Court repairs", startsAt: "2027-01-01T07:00:00Z" };
  const hold: range.Interval = { ...booking, id: "hold", state: "held", bookingId: "hold-id" };
  const selectedDay = { ...day("2027-01-01"), courts: [{ id: "1", name: "Court 1", active: true, intervals: [booking, closure, hold] }] };
  t.mock.method(globalThis, "fetch", async (url: string) => {
    const date = new URL(url, "http://localhost").searchParams.get("date")!;
    return { ok: true, json: async () => date === selectedDay.date ? selectedDay : day(date) } as Response;
  });
  const dates: string[] = [];
  const component = mount({ date: selectedDay.date, today: selectedDay.date, revision: 0, selectedDay, busy: false, onDate: (date: string) => dates.push(date) });
  t.after(component.dispose);
  let tree = await component.settle();
  const view = () => nodes(tree).find(node => node.props?.label === "Calendar view").props;
  const clickBooking = () => nodes(tree).find(node => node.props?.["aria-haspopup"] === "dialog").props.onClick({ currentTarget: {} });
  assert.match(text(tree), /Booking total: ₱1,200.00/);
  assert.doesNotMatch(text(tree), /Private guest/);
  assert.doesNotMatch(text(tree), /Unavailable/, "Weekly omits checkout holds");
  assert.equal(nodes(tree).filter(node => node.props?.["aria-haspopup"] === "dialog").length, 1, "only the actual booking opens a dialog");
  clickBooking();
  tree = await component.settle();
  assert.ok(nodes(tree).some(node => node.props?.id === "booking-id"));
  assert.deepEqual(dates, []);
  nodes(tree).find(node => node.props?.open === true).props.onOpenChange(false);
  nodes(tree).find(node => node.props?.["aria-label"]?.startsWith("Open Daily for")).props.onClick();
  tree = await component.settle();
  assert.equal(view().value, "daily");
  assert.deepEqual(dates, ["2026-12-28"]);

  const completedOnly = { ...selectedDay, courts: [{ ...selectedDay.courts[0], intervals: [booking] }] };
  component.render({ ...component.props(), selectedDay: completedOnly });
  tree = await component.settle();
  assert.match(text(tree), /completed/, "Daily keeps completed bookings in allocation details");
  assert.ok(!nodes(tree).some(node => node.props?.message === "Nothing scheduled for this day."));
  const timeline = nodes(tree).find(node => node.props?.day?.date === selectedDay.date);
  assert.deepEqual(timeline.props.day.courts[0].intervals, [], "completed bookings stay out of the occupancy timeline");

  component.render({ ...component.props(), selectedDay: null });
  tree = await component.settle();
  view().onChange("monthly");
  tree = await component.settle();
  assert.equal(nodes(tree).filter(node => node.type === "button" && text(node).startsWith("Open Daily for")).length, 42);
  const schedule = nodes(tree).find(node => node.props?.id === "monthly-schedule");
  assert.equal(nodes(schedule).filter(node => node.type === "li").length, 2, "omit holds and empty days");
  assert.ok(text(schedule).indexOf("Court repairs") < text(schedule).indexOf("Booking total"));
  assert.doesNotMatch(text(schedule), /Private guest|Unavailable/);
  const toggle = () => nodes(tree).find(node => node.props?.["aria-controls"] === "monthly-schedule").props;
  assert.equal(toggle()["aria-expanded"], true);
  toggle().onClick();
  tree = await component.settle();
  assert.equal(nodes(tree).find(node => node.props?.id === "monthly-schedule").props.hidden, true);
  toggle().onClick();
  tree = await component.settle();
  clickBooking();
  tree = await component.settle();
  assert.ok(nodes(tree).some(node => node.props?.id === "booking-id"));
  nodes(tree).find(node => node.props?.open === true).props.onOpenChange(false);
  nodes(tree).find(node => node.type === "button" && text(node).startsWith("Open Daily for")).props.onClick();
  tree = await component.settle();
  assert.equal(dates.at(-1), "2026-12-27", "adjacent-month date is selectable");
  assert.equal(view().value, "daily");
});
