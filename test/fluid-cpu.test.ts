import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { NextRequest, NextResponse } from "next/server";

function load(path: string, imports: Record<string, unknown>) {
  const source = readFileSync(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ESNext } });
  const exports: Record<string, any> = {};
  new Function("require", "exports", outputText)((name: string) => {
    assert.ok(name in imports, `Unexpected import: ${name}`);
    return imports[name];
  }, exports);
  return exports;
}

test("homepage bypasses Auth work while preserving recovery redirects and admin gating", async () => {
  let authCalls = 0;
  const { default: proxy } = load("../src/proxy.ts", {
    "next/server": { NextResponse },
    "@/lib/supabase/proxy": { createProxyClient() {
      authCalls++;
      return { getResponse: () => NextResponse.next(), supabase: { auth: { getClaims: async () => ({ data: null }) } } };
    } },
  });
  const home = await proxy(new NextRequest("https://example.com/"));
  assert.equal(home.status, 200);
  assert.equal(home.headers.get("set-cookie"), null);
  for (const [query, target] of [["code=recovery&next=%2Fadmin", "/auth/callback"], ["error_code=expired", "/auth/error"]]) {
    const response = await proxy(new NextRequest(`https://example.com/?${query}`));
    assert.equal(response.status, 307);
    assert.equal(response.headers.get("location"), `https://example.com${target}?${query}`);
  }
  assert.equal(authCalls, 0);
  const admin = await proxy(new NextRequest("https://example.com/admin/bookings"));
  assert.equal(authCalls, 1);
  assert.equal(admin.headers.get("location"), "https://example.com/login?next=%2Fadmin%2Fbookings");
});

test("login remains reachable with valid claims even when current account cannot enter admin", async () => {
  const { default: proxy } = load("../src/proxy.ts", {
    "next/server": { NextResponse },
    "@/lib/supabase/proxy": { createProxyClient: () => ({
      getResponse: () => NextResponse.next(),
      supabase: { auth: { getClaims: async () => ({ data: { claims: { sub: "stale-user" } } }) } },
    }) },
  });
  const response = await proxy(new NextRequest("https://example.com/login?next=/admin/bookings"));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("location"), null);
});

test("public preview uses existing visibility-aware listing without caching errors or changing default listing", async () => {
  const calls: string[] = [];
  let fail = false;
  const { GET } = load("../src/app/api/ethn/open-plays/route.ts", {
    "@/db/checkout-client": { getCheckoutPool: () => { throw new Error("No real DB in test"); } },
    "@/lib/admin/ethn-open-plays": {
      listUpcomingOpenPlays: async () => { calls.push("preview"); if (fail) throw new Error(); return [{ id: "public-preview" }]; },
      listPublicOpenPlays: async () => { calls.push("all"); return [{ id: "public-all" }]; },
    },
  });
  const preview = await GET(new Request("https://example.com/api/ethn/open-plays?preview=1"));
  assert.deepEqual(await preview.json(), [{ id: "public-preview" }]);
  assert.equal(preview.headers.get("cache-control"), "no-store");
  const all = await GET(new Request("https://example.com/api/ethn/open-plays"));
  assert.deepEqual(await all.json(), [{ id: "public-all" }]);
  fail = true;
  const failure = await GET(new Request("https://example.com/api/ethn/open-plays?preview=1"));
  assert.equal(failure.status, 503);
  assert.equal(failure.headers.get("cache-control"), "no-store");
  assert.deepEqual(calls, ["preview", "all", "preview"]);
});

test("homepage contains no request-time DB or Auth dependency; live preview fetched once with cleanup", () => {
  const home = readFileSync(new URL("../src/app/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(home, /connection\(|getCheckoutPool|force-dynamic|cookies\(/);
  assert.match(home, /afterBooking={<UpcomingOpenPlays \/>}/);
  const preview = readFileSync(new URL("../src/components/landing/upcoming-open-plays.tsx", import.meta.url), "utf8");
  assert.match(preview, /\/api\/ethn\/open-plays\?preview=1/);
  assert.match(preview, /return \(\) => controller\.abort\(\)/);
  assert.doesNotMatch(preview, /setInterval|setTimeout/);
});
