// Presentational analytics primitives (server components — pure render, no client JS).
import type { ReactNode } from "react";

export function KpiCard({
  label,
  value,
  sub,
  tone,
  icon,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: string;
  icon?: ReactNode;
}) {
  return (
    <div className="card card-hover p-4 sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-medium text-dim">{label}</div>
        {icon && <div className="text-dim">{icon}</div>}
      </div>
      <div className={`mt-2 text-2xl font-bold sm:text-3xl ${tone ?? ""}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-dim">{sub}</div>}
    </div>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card p-4 sm:p-5">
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
  return (
    <div>
      <div className="flex h-32 items-end gap-1">
        {data.map((d, i) => (
          <div key={i} className="group relative flex flex-1 flex-col items-center justify-end" title={`${d.full}: ${d.value}`}>
            <div className="absolute -top-5 hidden rounded bg-text px-1.5 py-0.5 text-[10px] text-surface group-hover:block">{d.value}</div>
            <div
              className="w-full rounded-t bg-accent/80 transition-colors group-hover:bg-accent"
              style={{ height: `${Math.max(d.value > 0 ? 6 : 2, (d.value / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1">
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
