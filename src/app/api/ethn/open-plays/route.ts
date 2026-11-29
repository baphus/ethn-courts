import { getCheckoutPool } from "@/db/checkout-client";
import { listPublicOpenPlays, listUpcomingOpenPlays } from "@/lib/admin/ethn-open-plays";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  try {
    const pool = { connect: () => getCheckoutPool().connect() };
    const events = new URL(request.url).searchParams.get("preview") === "1"
      ? await listUpcomingOpenPlays(pool) : await listPublicOpenPlays(pool);
    return Response.json(events, { headers: { "Cache-Control": "no-store" } });
  }
  catch { return Response.json({ error: "Service unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
