import test from "node:test";
import assert from "node:assert/strict";
import { projectEthnAuditRow } from "../src/lib/admin/ethn-audit-read";
test("settings activity shows only validated field changes, never arbitrary fields",()=>{
 const row=projectEthnAuditRow({id:"1",created_at:new Date(0),actor:"system",action:"settings.update",detail:{changes:[{field:"Hourly rate",target:"Court 2",before:"400.00",after:"450.00"},{field:"trackingToken",target:"Secret",before:"secret",after:"secret"}]}},new Set());
 assert.deepEqual(row.facts,[{label:"Court 2 · Hourly rate",value:"Before: 400.00 · After: 450.00"}]);
});
