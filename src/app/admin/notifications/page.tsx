"use client";

import { formatScheduleRange } from "@/lib/booking/schedule-label";
import { toast } from "sonner";

import { EmptyIcon } from "@/components/ui/empty-icon";

import { LoadingRows } from "@/components/admin/loading-slots";

import Link from "next/link";
import { Archive, ArchiveRestore, Check, ChevronDown, Eye } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/admin/dashboard/section-card";
import { useSidebarActivity } from "@/components/admin/admin-shell";

type Notification = { id: string; title: string; body: string; link: string; createdAt: string; readAt: string | null; kind?: "proof_submitted" | "booking_cancelled" | "refund_recorded" | null; booking?: { customerName: string; customerEmail: string | null; customerPhone: string | null; reference: string; bookingDate: string; paymentMethod: string | null; bookingTotal: string; slots: { courtName: string; startsAt: string; endsAt: string; durationMinutes: number; hourlyRate: string; lineAmount: string }[]; amount: string; amountKind: "booking_total" | "refund_amount" } | null };
const eventLabels: Record<NonNullable<Notification["kind"]>, string> = { proof_submitted: "Review requested", booking_cancelled: "Booking cancelled · FYI", refund_recorded: "Refund recorded · FYI" };
const money = (amount: string) => { const value = Number(amount); return Number.isFinite(value) ? new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(value) : amount; };
const dateTime = (value: string) => new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
const safeLink = (link: string) => /^\/admin\/bookings\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(link);
const message = (status: number) => status === 401 ? "Your session has expired. Sign in again." : status === 403 ? "Owner access is unavailable or has been revoked." : status === 404 ? "This notification is no longer available." : "Service unavailable. Please try again.";

export default function NotificationsPage() {
  return <Suspense fallback={<LoadingRows label="Loading notifications" />}><NotificationsInbox /></Suspense>;
}

function NotificationsInbox() {
  const [items, setItems] = useState<Notification[] | null>(null);
  const params = useSearchParams();
  const archived = params.get("archived") === "1";
  const unreadOnly = !archived && params.get("unread") === "1";
  function setFilter(filter: string) {
    const url = new URL(window.location.href);
    if (filter === "archived") url.searchParams.set("archived", "1");
    else url.searchParams.delete("archived");
    if (filter === "unread") url.searchParams.set("unread", "1");
    else url.searchParams.delete("unread");
    window.history.replaceState(null, "", url);
    void load(filter === "unread");
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sequence = useRef(0);
  const { counts, refreshCounts } = useSidebarActivity();
  const unreadCount = Math.max(counts?.unreadNotifications ?? 0, items?.filter(item => !item.readAt).length ?? 0);

  const load = useCallback(async (unread: boolean, background = false) => {
    const current = ++sequence.current;
    if (!background) { setItems(null); setError(""); }
    try {
      const response = await fetch(`/api/ethn/admin/notifications?unreadOnly=${unread}&archived=${archived}`, { cache: "no-store" });
      if (!response.ok) throw new Error(message(response.status));
      const data: Notification[] = await response.json();
      if (sequence.current === current) { setItems(data); setError(""); }
    } catch (e) { if (sequence.current === current) setError(e instanceof Error ? e.message : "Service unavailable. Please try again."); }
  }, [archived]);
  useEffect(() => { void load(unreadOnly); return () => { sequence.current++; }; }, [load, unreadOnly]);

  useEffect(() => {
    if (busy) return;
    const refresh = () => { if (!document.hidden) void load(unreadOnly, true); };
    const interval = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(interval); document.removeEventListener("visibilitychange", refresh); };
  }, [busy, load, unreadOnly]);

  function markReadOnOpen(id: string) {
    void fetch(`/api/ethn/admin/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH", keepalive: true }).then(response => {
      if (!response.ok) return;
      return response.json().then((result: { readAt: string }) => {
        setItems(current => current && (unreadOnly ? current.filter(item => item.id !== id) : current.map(item => item.id === id ? { ...item, readAt: result.readAt } : item)));
        return refreshCounts();
      });
    }).catch(() => {});
  }

  async function markRead(id: string) {
    sequence.current++;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/ethn/admin/notifications/${encodeURIComponent(id)}/read`, { method: "PATCH" });
      if (response.status >= 500) throw new Error();
      if (!response.ok) { toast.error("Notification was not marked as read."); setError(message(response.status)); return; }
      const result: { id: string; readAt: string } = await response.json();
      setItems(current => current && (unreadOnly ? current.filter(item => item.id !== result.id) : current.map(item => item.id === result.id ? { ...item, readAt: result.readAt } : item)));
      toast.success("Notification marked as read.");
      void refreshCounts().catch(() => setError("Notification marked as read, but counts could not refresh."));
    } catch { toast.warning("Read status could not be confirmed."); setError("Reload the inbox to check the current read status."); }
    finally { setBusy(false); }
  }

  async function archiveNotification(id: string) {
    sequence.current++;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/ethn/admin/notifications/${encodeURIComponent(id)}`, { method: archived ? "PATCH" : "DELETE" });
      if (!response.ok && response.status !== 404) throw new Error(message(response.status));
      setItems(current => current?.filter(item => item.id !== id) ?? null);
      await Promise.all([refreshCounts(), load(unreadOnly, true)]);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not update notification archive.");
    } finally { setBusy(false); }
  }

  async function markAllRead() {
    sequence.current++;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/ethn/admin/notifications/read-all", { method: "PATCH" });
      if (response.status >= 500) throw new Error();
      if (!response.ok) { toast.error("Notifications were not marked as read."); setError(message(response.status)); return; }
      setItems(current => current && (unreadOnly ? [] : current.map(item => ({ ...item, readAt: item.readAt ?? new Date().toISOString() }))));
      toast.success("All notifications marked as read.");
      await Promise.all([refreshCounts(), load(unreadOnly, true)]).catch(() => setError("Notifications were marked as read, but the inbox could not refresh."));
    } catch { toast.warning("Read status could not be confirmed."); setError("Reload the inbox to check the current read status."); }
    finally { setBusy(false); }
  }

  return <div className="w-full space-y-6 pb-24">
    <header className="space-y-2"><h1 className="text-3xl font-semibold tracking-tight">Notifications</h1><p className="max-w-2xl text-muted-foreground">Review payment proofs and keep up with booking changes.</p></header>
    <section aria-label="Notifications" className="overflow-hidden rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b p-5"><div><h2 className="text-lg font-semibold">{archived ? "Archived" : "Inbox"}</h2><p className="text-sm text-muted-foreground">Latest 50 · newest first</p></div><div className="flex flex-wrap items-center gap-3"><Segmented label="Filter notifications" disabled={busy} value={archived ? "archived" : unreadOnly ? "unread" : "all"} onChange={setFilter} options={[{ value: "all", label: counts ? `All (${counts.totalNotifications})` : "All" }, { value: "unread", label: counts ? `Unread (${counts.unreadNotifications})` : "Unread" }, { value: "archived", label: counts ? `Archived (${counts.archivedNotifications})` : "Archived" }]} /><Button type="button" variant="outline" disabled={busy || archived || !unreadCount} onClick={() => void markAllRead()}>Mark all read</Button></div></div>
      {error && <p role="alert" className="m-5 rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm">{error}</p>}
      {!items && !error && <LoadingRows label="Loading notifications" />}
      {items?.length === 0 && <p className="p-10 text-center text-sm text-muted-foreground"><EmptyIcon /> {archived ? "No archived notifications." : unreadOnly ? "You’re all caught up." : "No notifications yet."}</p>}
      {items && items.length > 0 && <ul className="divide-y">{items.map(item => <li key={item.id} className={`flex flex-col gap-2.5 px-4 py-3 transition-colors sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5 ${!item.readAt ? "bg-primary/[0.025]" : ""}`}><div className="min-w-0 flex-1 space-y-1.5"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{item.title}</h3>{item.kind && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${item.kind === "proof_submitted" ? "bg-amber-500/10 text-amber-700 dark:text-amber-300" : "bg-muted text-muted-foreground"}`}>{eventLabels[item.kind]}</span>}{!item.readAt && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">Unread</span>}</div><p className="text-sm text-muted-foreground">{item.body.replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, "booking")}</p>{item.booking && <details className="group rounded-lg border bg-muted/20 px-3 py-2"><summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 text-sm"><span><span className="font-semibold text-foreground">{item.booking.customerName}</span>{!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(item.booking.reference) && <span className="text-muted-foreground"> · {item.booking.reference}</span>}</span><span className="ml-auto flex items-center gap-3"><span className="font-semibold text-foreground">{item.booking.amountKind === "refund_amount" ? "Refund" : "Booking total"}: {money(item.booking.amount)}</span><ChevronDown aria-hidden="true" className="size-4 shrink-0 text-foreground motion-safe:transition-transform group-open:rotate-180" /></span></summary><div className="mt-3 grid gap-3 border-t pt-3 text-xs sm:grid-cols-2"><div><p className="font-semibold text-foreground">Customer details</p><p className="mt-1 text-muted-foreground">{item.booking.customerEmail || "Email unavailable"}<br />{item.booking.customerPhone || "Phone unavailable"}</p></div><div><p className="font-semibold text-foreground">Booking details</p><p className="mt-1 text-muted-foreground">{item.booking.bookingDate} · {item.booking.paymentMethod || "Payment method unavailable"}</p></div></div><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[360px] text-left text-xs"><thead className="text-muted-foreground"><tr><th className="py-2 pr-3 font-medium">Court & time</th><th className="py-2 px-2 text-right font-medium">Duration</th><th className="py-2 px-2 text-right font-medium">Rate / hour</th><th className="py-2 pl-2 text-right font-medium">Amount</th></tr></thead><tbody className="divide-y">{item.booking.slots.map((slot, index) => <tr key={`${slot.startsAt}-${index}`}><td className="py-2 pr-3 text-foreground">{slot.courtName}<span className="block text-muted-foreground">{formatScheduleRange(slot.startsAt, slot.endsAt)}</span></td><td className="px-2 py-2 text-right tabular-nums text-muted-foreground">{slot.durationMinutes} min</td><td className="px-2 py-2 text-right tabular-nums text-muted-foreground">{money(slot.hourlyRate)}</td><td className="py-2 pl-2 text-right tabular-nums text-foreground">{money(slot.lineAmount)}</td></tr>)}</tbody><tfoot><tr><th colSpan={3} className="border-t py-2 pr-2 text-right font-semibold text-foreground">Booking total</th><td className="border-t py-2 pl-2 text-right font-semibold tabular-nums text-foreground">{money(item.booking.bookingTotal)}</td></tr></tfoot></table></div></details>}<p className="text-xs text-muted-foreground"><time dateTime={item.createdAt}>{dateTime(item.createdAt)}</time> · {item.readAt ? "Read" : "Unread"}</p></div><div aria-label="Notification actions" className="grid grid-cols-3 items-center justify-items-center gap-2 self-center sm:shrink-0">
        <div>{safeLink(item.link) && <Tooltip><TooltipTrigger render={<Link href={item.link} onClick={() => { if (!archived && !item.readAt) markReadOnOpen(item.id); }} aria-label={`View booking: ${item.title}`} className="inline-flex size-10 items-center justify-center rounded-md border text-primary no-underline hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2" />}><Eye aria-hidden="true" className="size-4" /></TooltipTrigger><TooltipContent>View booking</TooltipContent></Tooltip>}</div>
        <div>{!archived && !item.readAt && <Tooltip><TooltipTrigger render={<Button type="button" variant="outline" className="size-10 p-0" disabled={busy} onClick={() => void markRead(item.id)} aria-label={`Mark read: ${item.title}`} />}><Check aria-hidden="true" className="size-4" /></TooltipTrigger><TooltipContent>Mark read</TooltipContent></Tooltip>}</div>
        <Tooltip><TooltipTrigger render={<Button type="button" variant="ghost" className="size-10 p-0" disabled={busy} onClick={() => void archiveNotification(item.id)} aria-label={`${archived ? "Restore" : "Archive"} notification: ${item.title}`} />}>{archived ? <ArchiveRestore aria-hidden="true" className="size-4" /> : <Archive aria-hidden="true" className="size-4" />}</TooltipTrigger><TooltipContent>{archived ? "Restore to inbox" : "Archive notification"}</TooltipContent></Tooltip>
      </div></li>)}</ul>}
    </section>
  </div>;
}
