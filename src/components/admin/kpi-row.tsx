import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export type Kpi = { label: string; value: ReactNode; Icon: LucideIcon; href?: string; warn?: boolean; children?: ReactNode };

export function KpiCard({ label, value, Icon, href, warn, children }: Kpi) {
  const className = "min-w-0 rounded-xl border bg-card p-3 shadow-sm sm:p-4 transition duration-200 motion-safe:hover:-translate-y-0.5 hover:shadow-md";
  const content = <>
    <div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-muted-foreground">{label}</p><Icon className="size-6 shrink-0 text-muted-foreground" aria-hidden="true" /></div>
    <div className={`mt-2 wrap-anywhere text-xl font-semibold tabular-nums tracking-tight ${warn ? "text-orange-600 dark:text-orange-400" : ""}`}>{value}</div>
    {children && <div className="mt-1">{children}</div>}
  </>;
  return href ? <Link href={href} className={`${className} focus-visible:outline-2 focus-visible:outline-ring`}>{content}</Link> : <div className={className}>{content}</div>;
}

export function KpiRow({ items, className = "grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))]" }: { items: Kpi[]; className?: string }) {
  return <div className={`grid gap-3 ${className}`}>{items.map(item => <KpiCard key={item.label} {...item} />)}</div>;
}
