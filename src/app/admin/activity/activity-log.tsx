"use client";

import { DateField } from "@/components/ui/date-field";
import { FormCombobox } from "@/components/ui/form-combobox";
import { activityCategories, activityEvents, type ActivityRow } from "@/lib/admin/activity-events";
import { ActivityTimeline } from "./activity-timeline";
import { EmptyIcon } from "@/components/ui/empty-icon";

import { TablePager } from "@/components/admin/table-pager";
import { LoadingRows } from "@/components/admin/loading-slots";

import { useEffect, useState } from "react";
import Link from "next/link.js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Filters = { from: string; to: string; action: string; q: string; actor: string; owner: string; category: string };
type Result = { rows: ActivityRow[]; page: number; limit: number; total: number; actions: string[]; owners: { id: string; label: string }[] };
const empty: Filters = { from: "", to: "", action: "", q: "", actor: "", owner: "", category: "" };

export default function ActivityLog() {
  const [draft, setDraft] = useState<Filters>(empty);
  const [filters, setFilters] = useState<Filters>(empty);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Result | null>(null);
  const [actions, setActions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [inputError, setInputError] = useState("");
  const [retry, setRetry] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const activeCount = Object.values(filters).filter(Boolean).length;

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError("");
    const params = new URLSearchParams({ page: String(page), limit: "20" });
    for (const [key, value] of Object.entries(filters)) if (value) params.set(key, value);
    async function load() {
      try {
        const response = await fetch(`/api/ethn/admin/activity?${params}`, { cache: "no-store", signal: controller.signal });
        if (!response.ok) {
          if (!controller.signal.aborted) setError(response.status === 401 ? "Your session ended. Please sign in again." : response.status === 403 ? "Owner access is no longer enabled for this account." : response.status === 400 ? "These filters could not be applied. Check the dates and try again." : "Activity logs are unavailable. Please try again later.");
          return;
        }
        const data = await response.json() as Result;
        if (!controller.signal.aborted) { const last = Math.min(1000, Math.max(1, Math.ceil(data.total / data.limit))); if (page > last) { setPage(last); return; } setResult(data); setActions(data.actions); }
      } catch {
        if (!controller.signal.aborted) setError("Activity logs are unavailable. Please try again later.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [filters, page, retry]);

  function apply(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) { setInputError("From date must be before or equal to the to date."); return; }
    setInputError(""); setPage(1); setFilters({ ...draft, q: filters.q }); setFiltersOpen(false);
  }

  function search(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = draft.q.trim();
    setInputError(""); setPage(1); setFilters({ ...filters, q });
  }

  return <div className="w-full space-y-5 pb-24">
    <header className="space-y-2"><h1 className="text-2xl font-semibold tracking-tight">Activity Logs</h1><p className="max-w-2xl text-muted-foreground">Booking updates and Owner activity, in order.</p></header>
    <div className="flex flex-wrap items-end gap-2">
      <form onSubmit={search} className="flex min-w-0 flex-wrap items-end gap-2" role="search" aria-label="Activity Logs">
        <label className="grid min-w-0 gap-1 text-sm font-medium" htmlFor="activity-search">Search activity<Input id="activity-search" type="search" value={draft.q} onChange={e => setDraft({ ...draft, q: e.target.value })} maxLength={100} autoComplete="off" spellCheck={false} enterKeyHint="search" aria-describedby="activity-search-hint" placeholder="Name, court, sale or expense" /></label>
        <span id="activity-search-hint" className="sr-only">Press Enter to search.</span>
      </form>
      <Popover open={filtersOpen} onOpenChange={open => { setFiltersOpen(open); if (open) { setDraft(previous => ({ ...filters, q: previous.q })); setInputError(""); } }}>
        <PopoverTrigger render={<Button variant="outline" />}>Filters{activeCount > 0 && ` (${activeCount})`}</PopoverTrigger>
        <PopoverContent className="max-h-[min(40rem,80dvh)] w-[min(30rem,calc(100vw-2rem))] overflow-y-auto p-4">
      <h2 className="text-lg font-semibold">Filter activity</h2><p className="mt-1 text-sm text-muted-foreground">Dates refer to when activity occurred, not the booking date.</p>
      <form onSubmit={apply} className="mt-4 divide-y">
         <fieldset className="pb-4"><legend className="mb-3 text-sm font-semibold">Who</legend><div className="grid gap-3 sm:grid-cols-2">
           <div><label className="mb-1 block text-sm" id="activity-actor-label" htmlFor="activity-actor">Actor type</label><FormCombobox id="activity-actor" value={draft.actor} onValueChange={actor => setDraft({ ...draft, actor, owner: "" })} options={[{value:"",label:"Everyone"},{value:"owner",label:"Owners"},{value:"customer",label:"Customers"},{value:"system",label:"System"},{value:"unavailable",label:"Actor unavailable"}]} /></div>
           <div><label className="mb-1 block text-sm" id="activity-owner-label" htmlFor="activity-owner">Owner</label><FormCombobox id="activity-owner" value={draft.owner} onValueChange={owner => setDraft({ ...draft, owner, actor: owner ? "owner" : draft.actor })} options={[{value:"",label:"All Owners"},...(result?.owners ?? []).map(owner=>({value:owner.id,label:owner.label}))]} /></div>
         </div></fieldset>
         <fieldset className="py-4"><legend className="pt-4 text-sm font-semibold">What</legend><div className="grid gap-3 sm:grid-cols-2">
           <div><label className="mb-1 block text-sm" id="activity-category-label" htmlFor="activity-category">Category</label><FormCombobox id="activity-category" value={draft.category} onValueChange={category => setDraft({ ...draft, category, action:"" })} options={[{value:"",label:"All categories"},...Object.entries(activityCategories).map(([value,label])=>({value,label}))]} /></div>
           <div><label className="mb-1 block text-sm" id="activity-action-label" htmlFor="activity-action">Action</label><FormCombobox id="activity-action" value={draft.action} onValueChange={action => setDraft({ ...draft, action })} options={[{value:"",label:"All actions"},...actions.filter(value=>!draft.category||activityEvents[value]?.category===draft.category).map(value=>({value,label:activityEvents[value]?.verb.replace(/^./,v=>v.toUpperCase()) ?? "Recorded activity"}))]} /></div>
         </div></fieldset>
         <fieldset className="py-4"><legend className="pt-4 text-sm font-semibold">When</legend><div className="grid gap-3 sm:grid-cols-2">
           <label className="space-y-1 text-sm" htmlFor="activity-from">From date<DateField id="activity-from" value={draft.from} onValueChange={from => setDraft({ ...draft, from })} /></label>
           <label className="space-y-1 text-sm" htmlFor="activity-to">To date<DateField id="activity-to" value={draft.to} onValueChange={to => setDraft({ ...draft, to })} /></label>
         </div><p className="mt-2 text-xs text-muted-foreground">Activity dates in Asia/Manila, not booking dates. Maximum range: 93 days.</p></fieldset>
         {inputError && <p role="alert" className="py-2 text-sm text-destructive">{inputError}</p>}
         <div className="flex flex-wrap gap-2 pt-4"><Button type="submit">Apply filters</Button><Button type="button" variant="outline" onClick={() => { setDraft(empty); setFilters({ ...empty }); setPage(1); setInputError(""); }}>Clear filters</Button></div>
       </form>
         </PopoverContent>
       </Popover>
       {activeCount > 0 && <Button type="button" variant="ghost" onClick={() => { setDraft(empty); setFilters({ ...empty }); setPage(1); setInputError(""); }}>Clear filters ({activeCount})</Button>}
     </div>
     {inputError && !filtersOpen && <p role="alert" className="text-sm text-destructive">{inputError}</p>}
     <section className="rounded-xl border bg-card p-5" aria-labelledby="activity-results">
       <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="activity-results" className="text-lg font-semibold">Recorded activity</h2><p className="text-xs text-muted-foreground">Newest first · Asia/Manila</p></div>
       {loading && <LoadingRows label="Loading activity" />}
       {error && <div role="alert" className="mt-4 space-y-3"><p className="text-sm text-destructive">{error} {error.includes("sign in") && <Link className="underline" href="/login?next=/admin/activity">Sign in</Link>}</p><Button variant="outline" onClick={() => setRetry(value => value + 1)}>Try again</Button></div>}
       {!loading && !error && result && (result.rows.length === 0 ? <p className="mt-4 text-center text-sm text-muted-foreground"><EmptyIcon /> No activity matches these filters. Try another name or clear filters.</p> : <ActivityTimeline rows={result.rows} />)}
       {!error && result && <div className="mt-4 border-t pt-4"><TablePager page={result.page} pageSize={result.limit} total={result.total} onPageChange={setPage} busy={loading} /></div>}
     </section>
   </div>;
}
