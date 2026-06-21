import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toggleStatus, deleteAutomation } from "./actions";
import { RunButton } from "./_run";

type Row = {
  id: string;
  name: string;
  status: "active" | "paused";
  instagram_accounts: { username: string | null } | null;
  triggers: { keyword_mode: string; keywords: string[] }[];
};

export default async function AutomationsPage({
  searchParams,
}: {
  searchParams: Promise<{ ran?: string }>;
}) {
  await requireOrg();
  const { ran } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("automations")
    .select("id, name, status, instagram_accounts(username), triggers(keyword_mode, keywords)")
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
      if (l.error && (l.error.includes("2534025") || l.error.includes("2534014"))) s.ineligible++;
    }
    stats.set(l.automation_id, s);
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Automations</h1>
        <Link href="/dashboard/automations/new" className="btn btn-primary">+ New</Link>
      </div>

      {ran !== undefined && (
        <p className="mt-4 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-sm text-accent">
          Queued {ran} recent comment{ran === "1" ? "" : "s"} for processing — matching ones get a DM shortly.
        </p>
      )}

      <div className="mt-6 space-y-3">
        {rows.length === 0 && (
          <div className="card flex flex-col items-center gap-3 p-10 text-center">
            <div className="text-sm text-dim">No automations yet.</div>
            <Link href="/dashboard/automations/new" className="btn btn-primary">Create your first automation</Link>
          </div>
        )}
        {rows.map((a) => {
          const trig = a.triggers?.[0];
          const anyWord = !trig || trig.keyword_mode === "any";
          const kws = anyWord ? [] : trig.keywords;
          const st = stats.get(a.id);
          const rate = st && st.sent + st.failed > 0 ? Math.round((st.sent / (st.sent + st.failed)) * 100) : null;
          return (
            <div key={a.id} className="card p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`h-2.5 w-2.5 flex-none rounded-full ${a.status === "active" ? "bg-success shadow-[0_0_0_3px_rgba(16,185,129,0.15)]" : "bg-dim"}`} />
                    <span className="truncate font-semibold">{a.name}</span>
                    <span className="text-xs text-dim">· @{a.instagram_accounts?.username ?? "—"}</span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-dim">When comment contains</span>
                    {anyWord ? (
                      <span className="pill bg-surface-2 text-dim">any word</span>
                    ) : (
                      <>
                        {kws.slice(0, 6).map((k) => <span key={k} className="pill bg-accent/12 text-accent">{k}</span>)}
                        {kws.length > 6 && <span className="pill bg-surface-2 text-dim">+{kws.length - 6}</span>}
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {a.status === "active" && <RunButton id={a.id} />}
                  <Link href={`/dashboard/automations/${a.id}/edit`} className="btn btn-ghost px-3 py-1.5 text-xs">Edit</Link>
                  <form action={toggleStatus}>
                    <input type="hidden" name="id" value={a.id} />
                    <input type="hidden" name="status" value={a.status} />
                    <button className="btn btn-ghost px-3 py-1.5 text-xs">{a.status === "active" ? "Pause" : "Activate"}</button>
                  </form>
                  <form action={deleteAutomation}>
                    <input type="hidden" name="id" value={a.id} />
                    <button aria-label="Delete" className="flex h-8 w-8 items-center justify-center rounded-lg text-dim hover:bg-danger/10 hover:text-danger">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" /></svg>
                    </button>
                  </form>
                </div>
              </div>
              {st && (st.sent || st.failed) ? (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3 text-[11px]">
                  <span className="rounded-md bg-success/12 px-2 py-0.5 font-semibold text-success">✓ {st.sent} delivered</span>
                  {st.failed > 0 && <span className="rounded-md bg-danger/12 px-2 py-0.5 font-semibold text-danger">✗ {st.failed} failed</span>}
                  {st.ineligible > 0 && <span className="rounded-md bg-warn/12 px-2 py-0.5 font-semibold text-warn">{st.ineligible} not eligible</span>}
                  {rate !== null && (
                    <span className="ml-auto flex items-center gap-2 text-dim">
                      <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-surface-2 sm:block"><span className="block h-full rounded-full bg-success" style={{ width: `${rate}%` }} /></span>
                      <span className="font-semibold text-text">{rate}%</span> delivery
                    </span>
                  )}
                </div>
              ) : (
                <div className="mt-3 border-t border-border/60 pt-3 text-[11px] text-dim">No runs yet — it fires automatically on new comments, or hit Run now.</div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
