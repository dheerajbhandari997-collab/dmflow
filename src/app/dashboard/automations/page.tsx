import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RunButton } from "./_run";
import { AutomationActions } from "./_actions-menu";

type Row = {
  id: string;
  name: string;
  status: "active" | "paused";
  instagram_accounts: { username: string | null } | null;
  triggers: { keyword_mode: string; keywords: string[]; media_scope: string }[];
};

export default async function AutomationsPage({
  searchParams,
}: {
  searchParams: Promise<{ ran?: string; fresh?: string }>;
}) {
  await requireOrg();
  const { ran, fresh } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("automations")
    .select("id, name, status, instagram_accounts(username), triggers(keyword_mode, keywords, media_scope)")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];

  // Per-automation run results (sent / failed / not-eligible) from message_log.
  const { data: logs } = await supabase.from("message_log").select("automation_id, status, error");
  const stats = new Map<string, { sent: number; failed: number; ineligible: number }>();
  for (const l of (logs ?? []) as { automation_id: string | null; status: string | null; error: string | null }[]) {
    if (!l.automation_id) continue;
    const s = stats.get(l.automation_id) ?? { sent: 0, failed: 0, ineligible: 0 };
    if (l.status === "sent") s.sent++;
    else if (l.status === "failed") {
      s.failed++;
      if (l.error && (l.error.includes("2534025") || l.error.includes("2534014") || l.error.includes("1545133"))) s.ineligible++;
    }
    stats.set(l.automation_id, s);
  }

  // Tracked link-click totals per automation.
  const { data: links } = await supabase.from("tracked_links").select("automation_id, clicks");
  const clicksByAuto = new Map<string, number>();
  for (const l of (links ?? []) as { automation_id: string | null; clicks: number | null }[]) {
    if (!l.automation_id) continue;
    clicksByAuto.set(l.automation_id, (clicksByAuto.get(l.automation_id) ?? 0) + (l.clicks ?? 0));
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-[28px]">Automations</h1>
          <p className="mt-0.5 text-sm text-dim">Turn comments into DMs, automatically.</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/dashboard/automations/templates" className="btn btn-ghost">📋 Templates</Link>
          <Link href="/dashboard/automations/new" className="btn btn-primary">+ New automation</Link>
        </div>
      </div>

      {ran !== undefined && (() => {
        const total = Number(ran);
        const newCount = fresh !== undefined ? Number(fresh) : null;
        if (total === 0)
          return <p className="mt-4 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-warn">No comments found in the last 7 days on the matching post(s).</p>;
        if (newCount === 0)
          return <p className="mt-4 rounded-lg border border-warn/30 bg-warn/10 px-3 py-2 text-sm text-warn">Scanned {total} recent comment{total === 1 ? "" : "s"} — everyone was already DM&apos;d, so nothing new to send. (We never DM the same person twice for a post.)</p>;
        return <p className="mt-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">✓ Scanned {total} comment{total === 1 ? "" : "s"} — sending DMs to {newCount ?? "matching"} new commenter{newCount === 1 ? "" : "s"} now. Check Insights in a moment.</p>;
      })()}

      <div className="mt-6 space-y-3">
        {rows.length === 0 && (
          <div className="card flex flex-col items-center gap-3 p-10 text-center">
            <div className="text-3xl">⚡</div>
            <div className="text-sm font-medium">No automations yet</div>
            <div className="text-xs text-dim">Start from a ready-made template — live in under a minute.</div>
            <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
              <Link href="/dashboard/automations/templates" className="btn btn-primary">Browse templates</Link>
              <Link href="/dashboard/automations/new" className="btn btn-ghost">Start from scratch</Link>
            </div>
          </div>
        )}
        {rows.map((a) => {
          const trig = a.triggers?.[0];
          const anyWord = !trig || trig.keyword_mode === "any";
          const kws = anyWord ? [] : trig.keywords;
          const st = stats.get(a.id);
          const clicks = clicksByAuto.get(a.id) ?? 0;
          return (
            <div key={a.id} className="card p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 flex-none rounded-full ${a.status === "active" ? "bg-success shadow-[0_0_0_3px_rgba(16,185,129,0.15)]" : "bg-dim"}`} />
                    <span className="truncate font-semibold">{a.name}</span>
                    <span className="text-xs text-dim">· @{a.instagram_accounts?.username ?? "—"}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px] text-dim">
                    <span>💬 Comments</span>
                    {anyWord ? (
                      <span className="pill bg-surface-2 text-dim">anything</span>
                    ) : (
                      <>
                        {kws.slice(0, 4).map((k) => <span key={k} className="pill bg-accent/12 text-accent">{k}</span>)}
                        {kws.length > 4 && <span className="pill bg-surface-2 text-dim">+{kws.length - 4}</span>}
                      </>
                    )}
                    <span>on {trig?.media_scope === "specific" ? "a chosen post" : "any post"}</span>
                    <span className="text-accent">→</span>
                    <span>get your DM</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {a.status === "active" && <RunButton id={a.id} />}
                  <Link href={`/dashboard/automations/${a.id}/edit`} className="btn btn-ghost px-3 py-1.5 text-xs">Edit</Link>
                  <AutomationActions id={a.id} status={a.status} />
                </div>
              </div>
              {st && (st.sent || clicks > 0) ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-[11px]">
                  <span className="rounded-md bg-success/12 px-2 py-0.5 font-semibold text-success">✓ {st.sent} DM{st.sent === 1 ? "" : "s"} sent</span>
                  {clicks > 0 && <span className="rounded-md bg-accent/12 px-2 py-0.5 font-semibold text-accent">🔗 {clicks} link tap{clicks === 1 ? "" : "s"}</span>}
                </div>
              ) : (
                <div className="mt-3 border-t border-border/60 pt-3 text-[11px] text-dim">✨ Ready — it&apos;ll DM people automatically when they comment. Or tap “Run now” to test on recent comments.</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
