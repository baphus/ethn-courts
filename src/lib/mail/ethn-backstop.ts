import type { Pool } from "pg";
import { drainEthnOutbox, validateEthnOutboxConfig } from "./ethn-worker";

export function ethnBackstopConfig(env: Record<string, string | undefined>) {
  if (env.ETHN_MAIL_ENABLED !== "1") return null;
  const config = { from: env.ETHN_MAIL_FROM ?? "", appUrl: env.ETHN_APP_URL ?? "", ...(env.NODE_ENV === "development" ? { allowLocalHttp: true } : {}) };
  try {
    validateEthnOutboxConfig({ ...config, bookingId: "00000000-0000-0000-0000-000000000000" });
    return config;
  } catch { return null; }
}

export async function drainEthnBackstop(pool: Pool, transport: Parameters<typeof drainEthnOutbox>[1], config: Omit<Parameters<typeof drainEthnOutbox>[2], "bookingId">) {
  const { rows } = await pool.query<{ booking_id: string }>(`SELECT booking_id FROM ethn.email_outbox
    WHERE (status = 'pending' AND available_at <= now()) OR (status = 'sending' AND claimed_at < now() - interval '15 minutes')
    GROUP BY booking_id ORDER BY min(available_at), booking_id LIMIT 25`);
  let claimed = 0;
  // shortcut: daily recovery handles at most 25 bookings; use a more frequent approved scheduler if backlog persists.
  for (let offset = 0; offset < rows.length; offset += 5) {
    const results = await Promise.allSettled(rows.slice(offset, offset + 5).map(row => drainEthnOutbox(pool, transport, { ...config, bookingId: row.booking_id })));
    for (const result of results) if (result.status === "fulfilled") claimed += result.value.claimed;
    if (results.some(result => result.status === "rejected")) throw new Error("OUTBOX_BATCH_UNAVAILABLE");
  }
  return { bookingsProcessed: rows.length, claimed };
}
