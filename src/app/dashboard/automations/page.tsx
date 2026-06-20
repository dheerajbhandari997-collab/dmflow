import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toggleStatus, deleteAutomation } from "./actions";
import { RunButton } from "./_run";

type Row = {
  id: string;
  name: string;
  status: "active" | "paused";
  media_scope: string;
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
    .select("id, name, status, media_scope, instagram_accounts(username), triggers(keyword_mode, keywords)")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];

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
          const kw = trig && trig.keyword_mode !== "any" ? trig.keywords.join(", ") : "any comment";
          const isSinglePost = a.media_scope === "specific";
          return (
            <div key={a.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${a.status === "active" ? "bg-success" : "bg-dim"}`} />
                  <span className="truncate font-semibold">{a.name}</span>
                </div>
                <div className="mt-1 truncate text-xs text-dim">
                  @{a.instagram_accounts?.username ?? "—"} · triggers on {kw}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`pill ${a.status === "active" ? "bg-success/15 text-success" : "bg-surface-2 text-dim"}`}>
                  {a.status}
                </span>
                {a.status === "active" && isSinglePost && <RunButton id={a.id} />}
                <Link href={`/dashboard/automations/${a.id}/edit`} className="btn btn-ghost px-3 py-1.5 text-xs">Edit</Link>
                <form action={toggleStatus}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="status" value={a.status} />
                  <button className="btn btn-ghost px-3 py-1.5 text-xs">{a.status === "active" ? "Pause" : "Activate"}</button>
                </form>
                <form action={deleteAutomation}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="rounded-lg px-2 py-1.5 text-xs text-danger hover:bg-danger/10">Delete</button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
