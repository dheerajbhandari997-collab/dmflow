// Presentational analytics primitives (server components — pure render, no client JS).
import type { ReactNode } from "react";

export function KpiCard({
  label,
  value,
  sub,
  tone,
  icon,
  chipClass,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: string;
  icon?: ReactNode;
  chipClass?: string;
}) {
  return (
    <div className="card card-hover p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-wide text-dim">{label}</div>
        {icon && (
          <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${chipClass ?? "bg-accent/12 text-accent"}`}>
            {icon}
          </span>
        )}
      </div>
      <div className={`mt-3 text-2xl font-extrabold tabular-nums sm:text-[30px] ${tone ?? ""}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-dim">{sub}</div>}
    </div>
  );
}

// Small inline icons for KPI chips.
export const ic = {
  send: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="m22 2-7 20-4-9-9-4z" /><path d="M22 2 11 13" /></svg>,
  rate: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M3 17l6-6 4 4 8-8" /><path d="M21 7v6h-6" /></svg>,
  users: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /></svg>,
  bolt: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M13 2 4 14h7l-1 8 10-12h-7z" /></svg>,
};

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card min-w-0 p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-sm font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

// Vertical bar chart from {label, value}[] using flex divs (responsive, no SVG/deps).
export function DayBars({ data }: { data: { label: string; full: string; value: number }[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const peak = data.reduce((a, b) => (b.value > a.value ? b : a), data[0]);
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between">
        <span className="text-2xl font-bold">{data.reduce((a, b) => a + b.value, 0)}</span>
        <span className="text-[11px] text-dim">peak {peak.value} · {peak.full}</span>
      </div>
      <div className="flex h-36 items-end gap-[3px]">
        {data.map((d, i) => (
          <div key={i} className="group relative flex h-full flex-1 flex-col justify-end" title={`${d.full}: ${d.value}`}>
            <div className="absolute -top-5 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-text px-1.5 py-0.5 text-[10px] text-surface group-hover:block">{d.value}</div>
            <div
              className="w-full rounded-md transition-all"
              style={{
                height: `${(d.value / max) * 100}%`,
                minHeight: d.value > 0 ? 8 : 3,
                background: d.value > 0 ? "linear-gradient(180deg,#a78bfa,#6366f1)" : "var(--color-surface-2)",
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-[3px]">
        {data.map((d, i) => (
          <div key={i} className="flex-1 text-center text-[9px] text-dim">{d.label}</div>
        ))}
      </div>
    </div>
  );
}

// Horizontal labelled bar for breakdowns.
export function StatBar({ label, value, total, color }: { label: string; value: number; total: number; color: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div>
      <div className="mb-1 flex items-center justify-between text-xs">
        <span className="text-dim">{label}</span>
        <span className="font-medium">{value} <span className="text-dim">· {pct}%</span></span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-2">
        <div className={`h-full rounded-full ${color}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

export function relativeTime(iso: string | null): string {
  if (!iso) return "";
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}
