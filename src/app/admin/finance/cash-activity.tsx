"use client";

import { useDashboardResource } from "@/components/admin/dashboard/dashboard-resource";
import { Skeleton } from "@/components/ui/skeleton";
import { CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { usePrefersReducedMotion } from "@/components/admin/dashboard/section-card";
import { LoadingRows } from "@/components/admin/loading-slots";
import { Button } from "@/components/ui/button";
import { cashChange, formatCashAmount, type CashReport } from "@/lib/admin/finance-cash";
import { FinanceInfo } from "./finance-info";
import { KpiCard } from "@/components/admin/kpi-row";
import { Wallet } from "lucide-react";

const series = [["receipts", "Receipts"], ["outflows", "Outflows"]] as const;
const metrics = [["bookingPayments", "Booking receipts"], ["otherSales", "Other sales"], ["expenses", "Expenses"], ["refunds", "Recorded refunds"], ["net", "Net recorded cash"]] as const;
const colors = ["#0ea5e9", "#8b5cf6", "var(--chart-1)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)"];
const pesos = new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" });

export function CashActivity({ from, to }: { from: string; to: string }) {
  const { data: report, error, loading, retry } = useDashboardResource<CashReport>(`/api/ethn/admin/finance?${new URLSearchParams({ basis: "cash", from, to })}`);
  const reduce = usePrefersReducedMotion();
  const methods = report?.paymentMethods.map((row, index) => ({ ...row, color: colors[index % colors.length] })) ?? [];
  const methodTotal = methods.reduce((sum, { amount }) => sum + Number(amount), 0);
  const donut = methodTotal > 0 && methods.every(row => Number(row.amount) >= 0);
  const slices = methods.filter(row => Number(row.amount) > 0);
  return <section className="space-y-4" aria-labelledby="cash-activity-heading" aria-busy={loading}>
    <div className="flex items-center gap-2"><h2 id="cash-activity-heading" className="text-lg font-semibold">Finance overview</h2><FinanceInfo label="About cash activity">Verified payments count on the date received. Net recorded cash is booking payments plus other sales, minus expenses and recorded refunds.</FinanceInfo></div>
    {error && <p role="alert">{error} <Button variant="link" onClick={retry}>Retry</Button></p>}
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">{metrics.map(([key, label]) => {
        const change = report && cashChange(report.current[key], report.previous[key]);
        return <KpiCard key={key} label={label} Icon={Wallet} value={report ? formatCashAmount(report.current[key]) : error ? "Unavailable" : <Skeleton className="h-7 w-24 motion-reduce:animate-none" />}>{change && <span className="rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">{change} vs previous period</span>}</KpiCard>;
      })}</div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 rounded-xl border bg-card p-5 shadow-sm"><div className="mb-5"><h3 className="font-semibold">Receipts vs outflows</h3><p className="mt-1 text-sm text-muted-foreground">Receipts: booking payments + other sales. Outflows: expenses + refunds.</p></div>
          {report ? <div className="h-72 w-full"><ResponsiveContainer><LineChart data={report.daily.map(day => ({ date: day.date, receipts: Number(day.bookingPayments) + Number(day.otherSales), outflows: Number(day.expenses) + Number(day.refunds) }))}>
            <CartesianGrid strokeDasharray="4 4" vertical={false} /><XAxis dataKey="date" tick={{ fontSize: 11 }} /><YAxis tick={{ fontSize: 11 }} /><Tooltip formatter={value => pesos.format(Number(value))} /><Legend />
            {series.map(([key, label], i) => <Line key={key} dataKey={key} name={label} stroke={i ? "#ef4444" : "#0ea5e9"} strokeWidth={2} strokeDasharray={i ? `${i + 2} ${i + 1}` : undefined} dot={false} />)}
          </LineChart></ResponsiveContainer></div> : !error && <Skeleton className="h-72 w-full motion-reduce:animate-none" />}
        </div>
        <aside className="space-y-4"><section className="rounded-xl border bg-card p-5 shadow-sm"><h3 className="font-semibold">Payment methods</h3><p className="mt-1 text-xs text-muted-foreground">Verified booking receipts</p><div className="mt-4 space-y-3">{!report && !error && <LoadingRows label="Loading payment methods" />}
            {report && methodTotal === 0 && <p className="text-sm text-muted-foreground">No verified booking receipts in this period.</p>}
            {donut && <div className="relative mx-auto size-40" role="img" aria-label={`Verified booking receipts ${pesos.format(methodTotal)}; breakdown listed below`}>
              <ResponsiveContainer><PieChart><Pie data={slices.map(row => ({ ...row, value: Number(row.amount) }))} dataKey="value" innerRadius={54} outerRadius={75} paddingAngle={2} stroke="none" isAnimationActive={!reduce} animationDuration={700}>{slices.map(row => <Cell key={row.id} fill={row.color} />)}</Pie></PieChart></ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><p className="text-xs text-muted-foreground">Receipts</p><p className="text-sm font-semibold tabular-nums">{pesos.format(methodTotal)}</p></div></div>
            </div>}
            {methods.map(({ id, name, amount, color }) => <div key={id} className="flex justify-between gap-3 text-sm"><span className="flex min-w-0 items-center gap-2"><span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: color }} /><span className="break-words">{name}</span></span><span className="text-right tabular-nums">{formatCashAmount(amount)}{donut && <span className="ml-2 text-muted-foreground">{(Number(amount) / methodTotal * 100).toFixed(1)}%</span>}</span></div>)}</div></section>
          <details className="rounded-xl border bg-card p-5 shadow-sm"><summary className="cursor-pointer font-semibold">Expense categories</summary><p className="mt-1 text-xs text-muted-foreground">Highest amounts by ledger date, including corrections</p><div className="mt-4 space-y-3">{!report ? !error && <LoadingRows label="Loading expense categories" /> : report.expenseCategories.length ? [...report.expenseCategories].sort((a, b) => Number(b.amount) - Number(a.amount)).slice(0, 5).map(item => <div key={item.category} className="flex justify-between gap-3 text-sm"><span>{item.category}</span><span className="tabular-nums">{formatCashAmount(item.amount)}</span></div>) : <p className="text-sm text-muted-foreground">No expenses in this period.</p>}</div></details></aside>
      </div>
  </section>;
}
