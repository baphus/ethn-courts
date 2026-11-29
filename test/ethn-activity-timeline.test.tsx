import test from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ActivityTimeline } from "../src/app/admin/activity/activity-timeline";
import { projectEthnAuditRow } from "../src/lib/admin/ethn-audit-read";
import ActivityLog from "../src/app/admin/activity/activity-log";
import { activityDay } from "../src/lib/admin/activity-events";
const actor = "00000000-0000-4000-8000-000000000041";
test("activity search renders without a redundant Search button", () => {
 const html = renderToStaticMarkup(<ActivityLog />);
 assert.match(html, /Search activity/);
 assert.ok(!/<button[^>]*>Search<\/button>/.test(html));
 assert.ok(!html.includes("UUID"));
});
test("timeline renders readable chronological records without visible UUIDs or raw private detail", () => {
  const row = projectEthnAuditRow({id:"1",actor,actor_name:"Maria Santos",action:"payment.approve",created_at:new Date("2026-11-29T06:42:00Z"),guest_name:"Ana Reyes",resource_name:"Court 2",detail:{reference:"PRIVATE",proofPath:"PRIVATE"}},new Set([actor]));
  const html=renderToStaticMarkup(<ActivityTimeline rows={[row]} />);
  assert.match(html,/Maria Santos/);assert.match(html,/approved payment/);assert.match(html,/Ana Reyes/);assert.match(html,/Activity details/);
  assert.ok(!html.includes(actor));assert.ok(!html.includes("PRIVATE"));assert.ok(!html.includes("payment.approve"));
  assert.equal(activityDay("2026-11-28T16:01:00Z",new Date("2026-11-29T01:00:00Z")),"Today · 29 November 2026");
});
