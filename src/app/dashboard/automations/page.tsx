import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { toggleStatus, deleteAutomation } from "./actions";

type Row = {
  id: string;
  name: string;
  status: "active" | "paused";
  instagram_accounts: { username: string | null } | null;
  triggers: { keyword_mode: string; keywords: string[] }[];
};

export default async function AutomationsPage() {
  await requireOrg();
  const supabase = await createClient();
  const { data } = await supabase
    .from("automations")
    .select("id, name, status, instagram_accounts(username), triggers(keyword_mode, keywords)")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">Automations</h1>
        <Link href="/dashboard/automations/new"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          New automation
        </Link>
      </div>

      <div className="mt-6 space-y-3">
        {rows.length === 0 && (
          <p className="text-sm text-neutral-500">
            No automations yet. Create one to start replying to comments with DMs.
          </p>
        )}
        {rows.map((a) => {
          const trig = a.triggers?.[0];
          const kw = trig && trig.keyword_mode !== "any" ? trig.keywords.join(", ") : "any comment";
          return (
            <div key={a.id} className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4">
              <div>
                <div className="font-semibold text-neutral-900">{a.name}</div>
                <div className="mt-0.5 text-xs text-neutral-500">
                  @{a.instagram_accounts?.username ?? "—"} · triggers on: {kw}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${a.status === "active" ? "bg-green-100 text-green-700" : "bg-neutral-100 text-neutral-600"}`}>
                  {a.status}
                </span>
                <Link href={`/dashboard/automations/${a.id}/edit`}
                  className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium hover:bg-neutral-50">
                  Edit
                </Link>
                <form action={toggleStatus}>
                  <input type="hidden" name="id" value={a.id} />
                  <input type="hidden" name="status" value={a.status} />
                  <button className="rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-medium hover:bg-neutral-50">
                    {a.status === "active" ? "Pause" : "Activate"}
                  </button>
                </form>
                <form action={deleteAutomation}>
                  <input type="hidden" name="id" value={a.id} />
                  <button className="rounded-lg px-2 py-1.5 text-xs text-red-500 hover:bg-red-50">Delete</button>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
