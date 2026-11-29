"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import NextTopLoader from "nextjs-toploader";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import AdminSidebar from "./admin-sidebar";
import ThemeToggle from "./theme-toggle";

interface Props {
  email: string;
  name: string | null;
  className?: string;
  children: React.ReactNode;
}

type SidebarCounts = { pendingBookings: number; totalNotifications: number; archivedNotifications: number; unreadNotifications: number; unreadSummary: { label: string; count: number }[] };
const countsInterval = 120_000;
const SidebarActivity = createContext<{
  counts: SidebarCounts | null;
  refreshCounts: () => Promise<void>;
}>({ counts: null, refreshCounts: async () => {} });
export const useSidebarActivity = () => useContext(SidebarActivity);

export default function AdminShell({ email, name, className, children }: Props) {
  const [counts, setCounts] = useState<SidebarCounts | null>(null);
  const request = useRef<{ controller: AbortController; done: Promise<void>; next?: Promise<void> } | null>(null);
  const latest = useRef<{ counts: SidebarCounts; at: number } | null>(null);
  const lastStart = useRef(-Infinity);
  const timer = useRef<number | undefined>(undefined);
  const pathname = usePathname();
  const [unreadSummary, setUnreadSummary] = useState<SidebarCounts | null>(null);
  const summaryPending = useRef(false);
  const showSummary = useCallback((nextCounts: SidebarCounts) => {
    if (!summaryPending.current) return;
    summaryPending.current = false;
    try { sessionStorage.removeItem("ethn:show-unread-after-login"); } catch { /* Storage is optional. */ }
    if (nextCounts.unreadNotifications > 0) setUnreadSummary(nextCounts);
  }, []);
  const fetchCounts = useCallback(() => {
    if (request.current) return request.current.done;
    const controller = new AbortController();
    lastStart.current = performance.now();
    const done = (async () => {
      try {
        const response = await fetch("/api/ethn/admin/sidebar-counts", { cache: "no-store", signal: controller.signal });
        if (response.ok) {
          const nextCounts: SidebarCounts = await response.json();
          if (controller.signal.aborted) return;
          latest.current = { counts: nextCounts, at: lastStart.current };
          setCounts(nextCounts);
          showSummary(nextCounts);
        } else if (!controller.signal.aborted && (response.status === 401 || response.status === 403)) {
          latest.current = null;
          setCounts(null);
        }
      } catch { /* Keep last successful counts on transient failure. */ }
      finally { if (request.current?.controller === controller) request.current = null; }
    })();
    request.current = { controller, done };
    return done;
  }, [showSummary]);

  // A read already running may predate the mutation. Share one follow-up read.
  const refreshCounts = useCallback(() => {
    const active = request.current;
    if (!active) return fetchCounts();
    return active.next ??= active.done.then(() => {
      if (!active.controller.signal.aborted) return fetchCounts();
    });
  }, [fetchCounts]);

  const syncCounts = useCallback(function sync() {
    window.clearTimeout(timer.current);
    if (document.hidden) return;
    const remaining = countsInterval - (performance.now() - lastStart.current);
    if (remaining <= 0) {
      void fetchCounts();
      timer.current = window.setTimeout(sync, countsInterval);
    } else {
      timer.current = window.setTimeout(sync, remaining);
    }
  }, [fetchCounts]);

  useEffect(() => {
    let signedIn = false;
    try {
      signedIn = sessionStorage.getItem("ethn:show-unread-after-login") === "1";
    } catch { /* Dashboard reminders do not need storage. */ }
    if (pathname === "/admin" || signedIn) {
      summaryPending.current = true;
      if (latest.current && performance.now() - latest.current.at < countsInterval) showSummary(latest.current.counts);
      else syncCounts();
    }
    return () => {
      summaryPending.current = false;
      setUnreadSummary(null);
    };
  }, [pathname, showSummary, syncCounts]);

  useEffect(() => {
    syncCounts();
    window.addEventListener("focus", syncCounts);
    document.addEventListener("visibilitychange", syncCounts);
    return () => {
      request.current?.controller.abort();
      request.current = null;
      lastStart.current = -Infinity;
      window.clearTimeout(timer.current);
      window.removeEventListener("focus", syncCounts);
      document.removeEventListener("visibilitychange", syncCounts);
    };
  }, [fetchCounts, syncCounts]);

  return <SidebarActivity.Provider value={{ counts, refreshCounts }}><TooltipProvider>
    <NextTopLoader color="var(--primary)" showSpinner={false} />
    <SidebarProvider className={`daylight admin-shell-canvas ${className ?? ""}`} style={{ "--sidebar-width": "15rem", "--sidebar-width-icon": "4rem" } as React.CSSProperties}>
      <div data-admin-shell className="contents">
        <AdminSidebar email={email} name={name} counts={counts} />
        <SidebarInset className="admin-frame min-w-0 overflow-x-clip">
          <div className="admin-workspace flex min-w-0 flex-1 flex-col gap-4 overflow-x-clip p-4 md:p-6">
            <div className="flex items-center gap-1 self-start md:hidden">
              <SidebarTrigger aria-label="Open sidebar" className="size-11" />
              <ThemeToggle />
            </div>
            {unreadSummary && <div className="flex items-start gap-2 rounded-xl border bg-card p-3">
              <div className="min-w-0 flex-1">
                <p role="status" className="font-semibold">{unreadSummary.unreadNotifications} unread notification{unreadSummary.unreadNotifications === 1 ? "" : "s"}</p>
                <p className="wrap-anywhere text-xs text-muted-foreground">{unreadSummary.unreadSummary.map(({ label, count }) => `${label}: ${count}`).join(" · ")}</p>
                <Link href="/admin/notifications?unread=1" className="inline-flex min-h-11 items-center text-sm font-medium text-primary underline underline-offset-4">Open unread inbox</Link>
              </div>
              <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Dismiss unread summary" onClick={() => setUnreadSummary(null)}><X /></Button>
            </div>}
            {children}
          </div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  </TooltipProvider></SidebarActivity.Provider>;
}
