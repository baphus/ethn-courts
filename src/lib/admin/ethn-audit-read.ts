import type { Pool } from "pg";
import { manilaDateStr, manilaWallClock } from "@/lib/booking/slots";
import type { StaffVerifier } from "./ethn-payments";
import { activityEvents, activityCategories, activityText, type ActivityFact } from "./activity-events";

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const actions = Object.keys(activityEvents);
const customerActions = new Set(["checkout", "booking.submit", "proof.reserve"]);
const versions = (v: unknown): v is string => typeof v === "string" && /^\d{1,20}$/.test(v);
const courtId = (v: unknown): v is string => typeof v === "string" && /^\d{1,12}$/.test(v);
const canonUuid = (v: unknown): v is string => typeof v === "string" && uuid.test(v);
const iso = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
function project(action: string, value: unknown): Record<string, unknown> {
  const d = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  const out: Record<string, unknown> = {};
  const put = (key: string, valid: (v: unknown) => boolean) => { if (valid(d[key])) out[key] = d[key]; };
  if (action === "checkout") { put("total", v => typeof v === "string" && /^\d{1,12}(?:\.\d{1,2})?$/.test(v)); put("settingsVersion", versions); }
  if (action === "booking.submit") put("outcome", v => v === "pending" || v === "payment_exception");
  if (action === "hours.update" || action === "settings.update") {
    put("oldVersion", versions); put("newVersion", versions);
    if (Array.isArray(d.courtIds) && d.courtIds.length <= 100 && d.courtIds.every(courtId)) out.courtIds = d.courtIds;
  }
  if (action === "calendar.block.create" || action === "calendar.block.release") { put("blockId", canonUuid); put("courtId", courtId); if (action.endsWith("create")) put("kind", v => v === "maintenance" || v === "private"); }
  if (action === "walkin.create") { put("courtId", courtId); put("startsAt", iso); put("endsAt", iso); }
  if (action === "internal.create") put("remarks", v => typeof v === "string" && v.length <= 500);
  if (action === "staff.update" || action === "owner.cutover") { put("userId", canonUuid); put("oldRole", v => v === null || v === "owner" || v === "staff"); put("newRole", v => v === null || v === "owner" || v === "staff"); put("oldEnabled", v => v === null || typeof v === "boolean"); put("newEnabled", v => v === null || typeof v === "boolean"); }
  if (action === "expense.edit" || action === "expense.delete") put("expenseId", canonUuid);
  if (action === "sale.edit" || action === "sale.delete") put("saleId", canonUuid);
  if (action === "booking.delete") { put("bookingId", canonUuid); put("reason", v => typeof v === "string" && v.length <= 500); }
  return out;
}
export function projectEthnAuditRow(row: Record<string, unknown>, staffActors: Set<string>) {
  const rawAction = typeof row.action === "string" ? row.action : "";
  const known = (actions as readonly string[]).includes(rawAction);
  const action = known ? rawAction : "unknown";
  const actor = typeof row.actor === "string" ? row.actor : "";
  const staffId = staffActors.has(actor) && uuid.test(actor) ? actor : null;
  const actorLabel = staffId ? "Owner" : customerActions.has(action) ? "Customer" : actor === "system" ? "System" : "Actor unavailable";
  const createdAt = row.created_at instanceof Date ? row.created_at.toISOString() : new Date(String(row.created_at)).toISOString();
  const event = activityEvents[action];
  const actorName = staffId ? activityText(row.actor_name) ?? "Owner" : actorLabel === "Customer" ? activityText(row.guest_name) ?? "Customer" : actorLabel;
  const guest = activityText(row.guest_name), resource = activityText(row.resource_name);
  const bookingDate = typeof row.operating_date === "string" && /^\d{4}-\d\d-\d\d$/.test(row.operating_date)
    ? new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Manila", day: "numeric", month: "short", year: "numeric" }).format(manilaWallClock(row.operating_date)) : null;
  const slotClock = new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" });
  const slot = row.starts_at instanceof Date && row.ends_at instanceof Date ? `Scheduled span: ${slotClock.format(row.starts_at)}–${slotClock.format(row.ends_at)}` : null;
  const context = [guest ? `Booking for ${guest}` : null, resource, bookingDate, slot].filter(Boolean).join(" · ") || null;
  const detail = known ? project(action, row.detail) : {};
  const facts: ActivityFact[] = [];
  const d = row.detail && typeof row.detail === "object" && !Array.isArray(row.detail) ? row.detail as Record<string, unknown> : {};
  if (known) {
    // Only explicitly selected business values reach display; never dump audit JSON.
    if (action === "settings.update" && Array.isArray(d.changes) && d.changes.length <= 500) {
      for (const change of d.changes) {
        if (!change || typeof change !== "object" || !["Court name", "Hourly rate"].includes(change.field)) continue;
        const target = activityText(change.target), before = activityText(change.before), after = activityText(change.after);
        if (target && before && after) facts.push({ label: `${target} · ${change.field}`, value: `Before: ${before} · After: ${after}` });
      }
    }
    if (["booking.cancel", "booking.refund", "booking_no_show_changed", "booking.delete"].includes(action)) {
      const reason = activityText(d.reason, 500); if (reason) facts.push({ label: "Reason", value: reason });
    }
    const money = (v: unknown) => typeof v === "string" && /^-?\d{1,12}(?:\.\d{1,2})?$/.test(v) ? `₱${v}` : null;
    if (["checkout", "internal.create", "walkin.create", "walkin.hold", "expense.create", "expense.edit", "booking.refund"].includes(action)) {
      const amount = money(action === "booking.refund" || action.startsWith("expense.") ? d.amount : d.total);
      if (amount) facts.push({ label: action === "booking.refund" ? "External refund recorded" : "Amount", value: amount });
    }
    if (action === "booking.refund") facts.push({ label: "Refund", value: "Recorded outside ETHN. ETHN did not send money." });
    if (action === "staff.update" && typeof d.newEnabled === "boolean") facts.push({ label: "Owner access", value: d.newEnabled ? "Enabled" : "Disabled" });
    if (action === "open_play.moderate" && typeof d.hidden === "boolean") facts.push({ label: "Visibility", value: d.hidden ? "Hidden" : "Visible" });
    if (action === "internal.create") { const remarks = activityText(detail.remarks, 500); if (remarks) facts.push({ label: "Remarks", value: remarks }); }
  }
  const verb = event?.verb ?? "recorded activity";
  return { id: String(row.id), occurredAt: createdAt, action, label: verb[0].toUpperCase() + verb.slice(1), actorLabel, actorId: staffId, actorName, bookingId: canonUuid(row.booking_id) ? row.booking_id : null, summary: `${actorName} ${verb}.`, context, category: event?.category ?? null, facts, detail };

}
function date(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number(value.slice(0, 4)) < 1) throw new Error("INVALID_INPUT");
  const instant = manilaWallClock(value);
  if (!Number.isFinite(instant.getTime()) || manilaDateStr(instant) !== value) throw new Error("INVALID_INPUT");
  return new Date(instant.getTime());
}
function numberParam(v: string | null, fallback: number, max: number) {
  if (v === null) return fallback;
  if (!/^[1-9]\d{0,5}$/.test(v) || Number(v) > max) throw new Error("INVALID_INPUT");
  return Number(v);
}
export async function getEthnAuditRead(pool: Pick<Pool,"connect">, verify: StaffVerifier, url: URL, lookupNames?: (ids: string[]) => Promise<Map<string, string>>) {
  const identity = await verify();
  if (!identity || !uuid.test(identity)) throw new Error("UNAUTHENTICATED");
  const params = url.searchParams, allowed = new Set(["from","to","action","q","page","limit","actor","owner","category"]);
  for (const key of new Set(params.keys())) if (!allowed.has(key) || params.getAll(key).length !== 1) throw new Error("INVALID_INPUT");
  const fromText = params.get("from"), toText = params.get("to"), actionFilter = params.get("action"), q = params.get("q");
  if ([fromText,toText,actionFilter,q].some(v => v !== null && v.length === 0)) throw new Error("INVALID_INPUT");
  if (actionFilter !== null && !(actions as readonly string[]).includes(actionFilter)) throw new Error("INVALID_INPUT");
  if (q !== null && (!q.trim() || q.length > 100 || /[\u0000-\u001f\u007f]/.test(q))) throw new Error("INVALID_INPUT");
  const actorFilter = params.get("actor"), ownerFilter = params.get("owner"), category = params.get("category");
  if (actorFilter !== null && !["owner","customer","system","unavailable"].includes(actorFilter)) throw new Error("INVALID_INPUT");
  if (ownerFilter !== null && !uuid.test(ownerFilter)) throw new Error("INVALID_INPUT");
  if (category !== null && !Object.hasOwn(activityCategories, category)) throw new Error("INVALID_INPUT");
  const page = numberParam(params.get("page"), 1, 1000), limit = numberParam(params.get("limit"), 20, 50);
  const from = fromText ? date(fromText) : null, to = toText ? date(toText) : null;
  if (from && to && (to.getTime() < from.getTime() || (to.getTime()-from.getTime())/86400000 > 92)) throw new Error("INVALID_INPUT");
  const client = await pool.connect(); let tx = false, discard = false, committing = false;
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY"); tx = true;
    const owner = await client.query("SELECT 1 FROM ethn.staff_access WHERE user_id=$1 AND enabled AND role='owner'", [identity]);
    if (!owner.rows.length) throw new Error("FORBIDDEN");
    const staff = await client.query("SELECT user_id::text AS id FROM ethn.staff_access WHERE role IN ('owner','staff')");
    const staffActors = new Set(staff.rows.map(r => r.id as string));
    const names = lookupNames ? await lookupNames([...staffActors]) : new Map<string, string>();
    const ownerOptions = [...staffActors].map(id => ({ id, label: activityText(names.get(id)) ?? "Owner (name unavailable)" }));
    const actorType = `CASE WHEN a.actor=ANY($6::text[]) THEN 'owner' WHEN a.action=ANY($7::text[]) THEN 'customer' WHEN a.actor='system' THEN 'system' ELSE 'unavailable' END`;
    const joins = `FROM ethn.audit a LEFT JOIN ethn.bookings b ON b.id=a.booking_id
      LEFT JOIN LATERAL (SELECT string_agg(DISTINCT c.name, ', ' ORDER BY c.name) AS court_names, min(i.starts_at) AS starts_at, max(i.ends_at) AS ends_at FROM ethn.booking_items i JOIN ethn.courts c ON c.id=i.court_id WHERE i.booking_id=a.booking_id) courts ON true
      LEFT JOIN ethn.courts court ON court.id::text=a.detail->>'courtId'
      LEFT JOIN ethn.sales sale ON sale.id::text=a.detail->>'saleId'
      LEFT JOIN ethn.expenses expense ON expense.id::text=a.detail->>'expenseId'`;
    const resource = "coalesce(courts.court_names,court.name,sale.description,expense.title)";
    const where = ["($1::timestamptz IS NULL OR a.created_at >= $1)", "($2::timestamptz IS NULL OR a.created_at < $2)", "($3::text IS NULL OR a.action=$3)",
      `($4::text IS NULL OR b.guest_name ILIKE $4 ESCAPE E'\\\\' OR ${resource} ILIKE $4 ESCAPE E'\\\\' OR a.actor=ANY($5::text[]) OR a.action=ANY($8::text[]))`,
      `($9::text IS NULL OR ${actorType}=$9)`, "($10::text IS NULL OR a.actor=$10)", "($11::text[] IS NULL OR a.action=ANY($11))"];
    const needle = q?.trim().toLocaleLowerCase();
    const values = [from?.toISOString() ?? null, to ? new Date(to.getTime()+86400000).toISOString() : null, actionFilter,
      q ? `%${q.trim().replace(/[\\%_]/g, "\\$&")}%` : null,
      ownerOptions.filter(o => needle && o.label.toLocaleLowerCase().includes(needle)).map(o => o.id),
      [...staffActors], [...customerActions], Object.entries(activityEvents).filter(([,e]) => needle && e.verb.toLocaleLowerCase().includes(needle)).map(([key])=>key),
      actorFilter, ownerFilter, category ? Object.entries(activityEvents).filter(([,e])=>e.category===category).map(([key])=>key) : null];
    const filter = where.join(" AND ");
    const total = Number((await client.query(`SELECT count(*)::text AS total ${joins} WHERE ${filter}`, values)).rows[0].total);
    const rows = (await client.query(`SELECT a.id::text,a.booking_id::text,a.actor,a.action,a.detail,a.created_at,b.guest_name,b.operating_date::text,courts.starts_at,courts.ends_at,${resource} AS resource_name ${joins} WHERE ${filter} ORDER BY a.created_at DESC,a.id DESC LIMIT $12 OFFSET $13`, [...values,limit,(page-1)*limit])).rows.map(r => projectEthnAuditRow({ ...r, actor_name: names.get(r.actor) }, staffActors));
    committing = true; await client.query("COMMIT"); tx = false;
    return { rows, page, limit, total, actions: [...actions], owners: ownerOptions };
  } catch (error) { if (committing) discard=true; else if (tx) try { await client.query("ROLLBACK"); } catch { discard=true; } if (error instanceof Error && ["UNAUTHENTICATED","FORBIDDEN","INVALID_INPUT"].includes(error.message)) throw error; throw new Error("AUDIT_UNAVAILABLE"); }
  finally { client.release(discard); }
}
export const ethnAuditDateForTest = date;
