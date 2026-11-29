import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

const userId = "00000000-0000-4000-8000-000000000001";

test("password reset uses restricted ETHN audit and stays successful when audit fails", async () => {
  for (const unavailable of [false, true]) {
    const queries: { sql: string; values: unknown[] }[] = [];
    const warnings: unknown[][] = [];
    const source = readFileSync(new URL("../src/app/api/auth/reset-password/route.ts", import.meta.url), "utf8");
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
    const imports: Record<string, unknown> = {
      "@sentry/nextjs": { captureException() {} },
      "@/lib/booking/errors": { LaneError: class extends Error {}, err: () => Response.json({}, { status: 500 }) },
      "@/lib/supabase/server": { createClient: async () => ({ auth: {
        getUser: async () => ({ data: { user: { id: userId } } }),
        updateUser: async () => ({ error: null }),
      } }) },
      "@/db/checkout-client": { getCheckoutPool: () => ({ query: async (sql: string, values: unknown[]) => {
        queries.push({ sql, values });
        if (unavailable) throw new Error("private database details");
        return { rows: [] };
      } }) },
      "@/lib/admin/validation": { resetPasswordBodySchema: { safeParse: () => ({ success: true, data: { password: "private-password" } }) } },
    };
    const exports: Record<string, any> = {};
    new Function("require", "exports", "console", outputText)((name: string) => {
      assert.ok(name in imports, `Unexpected import: ${name}`);
      return imports[name];
    }, exports, { ...console, warn: (...args: unknown[]) => warnings.push(args) });
    const response = await exports.POST(new Request("https://example.test/api/auth/reset-password", { method: "POST", body: "{}" }));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { ok: true });
    assert.equal(queries.length, 1);
    assert.match(queries[0].sql, /INSERT INTO ethn.audit/);
    assert.match(queries[0].sql, /auth.password_reset/);
    assert.deepEqual(queries[0].values, [userId]);
    assert.deepEqual(warnings, unavailable ? [["ETHN password reset audit unavailable"]] : []);
  }
});
