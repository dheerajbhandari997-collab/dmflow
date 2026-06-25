import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Insights · DMFlow" };

const IG_BLOCK = (e: string | null) => !!e && (e.includes("2534025") || e.includes("2534014") || e.includes("1545133") || e.includes("1545041"));

function ago(iso: string) {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function Metric({ label, value, sub, icon }: { label: string; value: string; sub?: string; icon: string }) {
  return (
    <div className="card p-5">
      <div className="flex items-start justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-dim">{label}</span>
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-base">{icon}</span>
      </div>
      <p className="mt-3 text-3xl font-bold tracking-tight">{value}</p>
      {sub && <p className="mt-1 text-xs text-dim">{sub}</p>}
    </div>
  );
}

export default async function AnalyticsPage() {
  await requireOrg();
  const supabase = await createClient();
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString();

  const [{ data: logs }, { data: links }, { count: contactsCount }, { data: autos }] = await Promise.all([
    supabase.from("message_log").select("automation_id, status, error, sent_at").gte("sent_at", since).order("sent_at", { ascending: false }),
    supabase.from("tracked_links").select("automation_id, clicks"),
    supabase.from("contacts").select("*", { count: "exact", head: true }),
    supabase.from("automations").select("id, name"),
  ]);

  type Log = { automation_id: string | null; status: string | null; error: string | null; sent_at: string };
  const rows = (logs ?? []) as Log[];
  const names = new Map((autos ?? []).map((a) => [a.id as string, a.name as string]));

  const sent = rows.filter((r) => r.status === "sent").length;
  // Instagram recipient-side blocks (private/closed accounts) — not a product failure.
  const igBlocked = rows.filter((r) => r.status === "failed" && IG_BLOCK(r.error)).length;
  const clicks = (links ?? []).reduce((n, l) => n + ((l.clicks as number) ?? 0), 0);

  // Per-automation performance.
  const clicksByAuto = new Map<string, number>();
  for (const l of links ?? []) {
    if (!l.automation_id) continue;
    clicksByAuto.set(l.automation_id as string, (clicksByAuto.get(l.automation_id as string) ?? 0) + ((l.clicks as number) ?? 0));
  }
  const perAuto = new Map<string, { sent: number; clicks: number }>();
  for (const r of rows) {
    if (!r.automation_id) continue;
    const e = perAuto.get(r.automation_id) ?? { sent: 0, clicks: clicksByAuto.get(r.automation_id) ?? 0 };
    if (r.status === "sent") e.sent++;
    perAuto.set(r.automation_id, e);
  }
  const topAutos = [...perAuto.entries()].sort((a, b) => b[1].sent - a[1].sent).slice(0, 6);

  // 14-day sent trend.
  const days: { label: string; count: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86_400_000);
    const key = d.toISOString().slice(0, 10);
    const count = rows.filter((r) => r.status === "sent" && r.sent_at.slice(0, 10) === key).length;
    days.push({ label: d.toLocaleDateString(undefined, { day: "numeric" }), count });
  }
  const maxDay = Math.max(1, ...days.map((d) => d.count));

  const recent = rows.filter((r) => r.status === "sent" || (r.status === "failed" && !IG_BLOCK(r.error))).slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="hero p-6 sm:p-7">
        <h1 className="text-2xl font-bold sm:text-[28px]">Insights</h1>
        <p className="mt-1 text-sm text-white/80">How your automations are performing — last 30 days.</p>
      </div>

      {/* Key metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="DMs sent" value={sent.toLocaleString()} icon="💬" sub="delivered to inboxes" />
        <Metric label="Link taps" value={clicks.toLocaleString()} icon="🔗" sub={sent > 0 && clicks > 0 ? `${Math.round((clicks / sent) * 100)}% of DMs tapped` : "from your DMs"} />
        <Metric label="Contacts" value={(contactsCount ?? 0).toLocaleString()} icon="👥" sub="leads captured" />
        <Metric label="Click rate" value={sent > 0 && clicks > 0 ? `${Math.round((clicks / sent) * 100)}%` : "—"} icon="📈" sub="DMs that got tapped" />
      </div>

      {igBlocked > 0 && (
        <p className="rounded-xl bg-surface-2/60 px-4 py-3 text-xs leading-snug text-dim">
          ℹ️ Instagram couldn&rsquo;t deliver to {igBlocked.toLocaleString()} {igBlocked === 1 ? "person" : "people"} with private accounts or closed DMs — a platform limit that affects every tool, not a problem with your automations.
        </p>
      )}

      {/* Trend */}
      <div className="card p-5">
        <h2 className="text-sm font-semibold">DMs sent · last 14 days</h2>
        <div className="mt-4 flex h-32 items-end gap-1.5">
          {days.map((d, i) => (
            <div key={i} className="group flex flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-[10px] font-semibold text-dim opacity-0 group-hover:opacity-100">{d.count}</span>
              <div className="w-full rounded-md bg-accent/80 transition-colors group-hover:bg-accent" style={{ height: `${Math.max(4, (d.count / maxDay) * 100)}%` }} />
              <span className="text-[10px] text-dim">{d.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Per-automation performance */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold">Top automations</h2>
          {topAutos.length === 0 ? (
            <p className="mt-4 text-sm text-dim">No DMs sent yet. <Link href="/dashboard/automations/templates" className="font-medium text-accent hover:underline">Start one →</Link></p>
          ) : (
            <div className="mt-3 space-y-2">
              {topAutos.map(([id, s]) => (
                <div key={id} className="flex items-center gap-3 rounded-xl bg-surface-2/50 px-3 py-2.5">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{names.get(id) ?? "Automation"}</span>
                  <span className="rounded-md bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success">{s.sent} sent</span>
                  {s.clicks > 0 && <span className="rounded-md bg-accent/12 px-2 py-0.5 text-[11px] font-semibold text-accent">🔗 {s.clicks}</span>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent activity */}
        <div className="card p-5">
          <h2 className="text-sm font-semibold">Recent activity</h2>
          {recent.length === 0 ? (
            <p className="mt-4 text-sm text-dim">Activity will show here as DMs go out.</p>
          ) : (
            <div className="mt-3 space-y-1">
              {recent.map((r, i) => {
                const ok = r.status === "sent";
                return (
                  <div key={i} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-surface-2/60">
                    <span className={`flex h-7 w-7 flex-none items-center justify-center rounded-full text-xs ${ok ? "bg-success/12 text-success" : "bg-danger/12 text-danger"}`}>{ok ? "✓" : "!"}</span>
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {ok ? "DM sent" : "Send failed"} · <span className="text-dim">{names.get(r.automation_id ?? "") ?? "automation"}</span>
                    </span>
                    <span className="flex-none text-xs text-dim">{ago(r.sent_at)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
