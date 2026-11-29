import { listInbox } from "@/lib/admin/ethn-notifications";
import { adminError, adminResponse, staffPool, verifyStaffIdentity } from "@/lib/admin/ethn-staff-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const values = params.getAll("unreadOnly");
  const archived = params.getAll("archived");
  if ([...params.keys()].some(key => key !== "unreadOnly" && key !== "archived") || [values, archived].some(group => group.length > 1 || (group.length && group[0] !== "true" && group[0] !== "false")) || (archived[0] === "true" && values[0] === "true")) return adminResponse({ error: "INVALID_INPUT" }, 400);
  try { return adminResponse(await listInbox(staffPool, verifyStaffIdentity, values[0] === "true", archived[0] === "true")); }
  catch (error) { return adminError(error); }
}
