import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";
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

// Run actual component handlers with in-memory hooks; no browser or database writes.
test("opening and closing keeps saved summary; saving converts hours and publishes only after success", async () => {
  type Node = { type: string; props: Record<string, any> };
  const states: any[] = [];
  let cursor = 0, mounted = false;
  const effects: (() => void)[] = [];
  const requests: any[] = [];
  const confirmations: string[] = [];
  const policy = { version: "1", intervalMinutes: 30, minimumMinutes: 60, anchorMinutes: 420, horizonDays: 365, holdMinutes: 10 };
  let finishSave: ((response: unknown) => void) | undefined;
  const jsx = (type: string, props: Node["props"]) => ({ type, props });
  const require = createRequire(import.meta.url);
  const source = ts.transpileModule(readFileSync(new URL("../src/app/admin/timing/timing-editor.tsx", import.meta.url), "utf8"), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exports: { default?: () => Node } = {};
  vm.runInNewContext(source, {
    exports,
    require: (id: string) => {
      if (id === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "Fragment" };
      if (id === "react") return {
        useState: (initial: unknown) => {
          const index = cursor++;
          if (!(index in states)) states[index] = initial;
          return [states[index], (next: any) => { states[index] = typeof next === "function" ? next(states[index]) : next; }];
        },
        useCallback: (callback: unknown) => callback,
        useEffect: (effect: () => void) => { if (!mounted) effects.push(effect); },
      };
      if (id === "./timing-display") return { clockValue, clockLabel, durationLabel };
      if (id === "@/components/ui/confirm") return { useConfirm: () => async (message: string) => { confirmations.push(message); return true; } };
      if (id === "sonner") return { toast: { success() {}, error() {}, warning() {} } };
      if (id.startsWith("@/components/")) return new Proxy({}, { get: (_, name) => name });
      return require(id);
    },
    fetch: async (_url: string, options?: { body?: string }) => {
      if (!options?.body) return { ok: true, json: async () => ({ ...policy }) };
      requests.push(JSON.parse(options.body));
      return new Promise(resolve => { finishSave = resolve; });
    },
  });
  const render = () => { cursor = 0; const tree = exports.default!(); mounted = true; return tree; };
  const nodes = (value: any): Node[] => Array.isArray(value) ? value.flatMap(nodes)
    : value && typeof value === "object" && "props" in value ? [value, ...nodes(value.props.children)] : [];
  const find = (tree: Node, type: string, name?: string) => nodes(tree).find(node => node.type === type && (!name || node.props.name === name))!;
  const text = (value: any): string => Array.isArray(value) ? value.map(text).join("")
    : value && typeof value === "object" && "props" in value ? text(value.props.children) : value == null ? "" : String(value);
  const summary = (tree: Node) => text(find(tree, "dl"));
  const settle = () => new Promise(resolve => setImmediate(resolve));
  render();
  effects.forEach(effect => effect());
  await settle();
  let tree = render();
  const savedSummary = summary(tree);
  assert.match(savedSummary, /30 minutes steps/);
  const toggle = (next: boolean) => find(render(), "Dialog").props.onOpenChange(next, { cancel() { assert.fail("Unedited dialog must close without confirmation"); } });
  toggle(true);
  tree = render();
  assert.equal(summary(tree), savedSummary);
  assert.equal(nodes(tree).find(node => node.type === "Button" && node.props.type === "submit")!.props.disabled, false);
  toggle(false);
  assert.equal(summary(render()), savedSummary);
  assert.equal(confirmations.length, 0);
  assert.equal(requests.length, 0);
  toggle(true);
  find(render(), "Input", "minimumHours").props.onChange({ target: { value: "2" } });
  find(render(), "Input", "holdMinutes").props.onChange({ target: { value: "12" } });
  tree = render();
  assert.equal(summary(tree), savedSummary);
  const saving = find(tree, "form").props.onSubmit({ preventDefault() {} });
  await settle();
  assert.deepEqual(requests[0], { ...policy, intervalMinutes: 60, minimumMinutes: 120, holdMinutes: 12 });
  assert.equal(summary(render()), savedSummary);
  finishSave!({ ok: true, status: 200, json: async () => ({ version: "2" }) });
  await saving;
  tree = render();
  assert.match(summary(tree), /1 hour steps/);
  assert.match(summary(tree), /Shortest booking2 hours/);
  assert.match(summary(tree), /Checkout hold12 minutes/);
  assert.equal(nodes(tree).find(node => node.type === "Button" && node.props.type === "submit")!.props.disabled, true);
});
