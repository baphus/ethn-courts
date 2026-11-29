import { dismissInboxNotification, restoreInboxNotification } from "@/lib/admin/ethn-notifications";
import { adminError, adminResponse, staffPool, verifyStaffIdentity } from "@/lib/admin/ethn-staff-server";
import { hasValidOrigin } from "@/lib/request-origin";

export const runtime = "nodejs";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!hasValidOrigin(request)) return adminResponse({ error: "INVALID_ORIGIN" }, 403);
  try {
    const restored = await restoreInboxNotification(staffPool, verifyStaffIdentity, (await params).id);
    return restored ? adminResponse({ restored: true }) : adminResponse({ error: "NOT_FOUND" }, 404);
  } catch (error) { return adminError(error); }
}

// Retained for existing clients; DELETE archives and never removes the row.
export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!hasValidOrigin(request)) return adminResponse({ error: "INVALID_ORIGIN" }, 403);
  try {
    const deleted = await dismissInboxNotification(staffPool, verifyStaffIdentity, (await params).id);
    return deleted ? adminResponse({ deleted: true }) : adminResponse({ error: "NOT_FOUND" }, 404);
  } catch (error) { return adminError(error); }
}
