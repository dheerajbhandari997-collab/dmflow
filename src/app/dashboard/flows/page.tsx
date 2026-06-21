import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createFlow } from "./actions";

export const dynamic = "force-dynamic";

type Flow = { id: string; name: string; status: string; updated_at: string; graph: { nodes?: unknown[] } };

export default async function FlowsPage() {
  await requireOrg();
  const supabase = await createClient();
  const { data } = await supabase.from("flows").select("id, name, status, updated_at, graph").order("updated_at", { ascending: false });
  const flows = (data ?? []) as Flow[];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-[28px]">Flows</h1>
          <p className="mt-0.5 text-sm text-dim">Build multi-step automations visually — drag, connect, done.</p>
        </div>
        <form action={createFlow}><button className="btn btn-primary">+ New flow</button></form>
      </div>

      {flows.length === 0 ? (
        <div className="card mt-6 p-10 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-2xl text-white" style={{ background: "var(--grad-brand)" }}>⚡</div>
          <h2 className="text-lg font-semibold">Create your first flow</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-dim">Chain triggers, DMs, delays and conditions on a visual canvas — like a mind-map for your Instagram automations.</p>
          <form action={createFlow}><button className="btn btn-primary mt-5">+ New flow</button></form>
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {flows.map((f) => (
            <Link key={f.id} href={`/dashboard/flows/${f.id}`} className="card card-hover p-4">
              <div className="flex items-center justify-between">
                <span className="truncate font-semibold">{f.name}</span>
                <span className={`pill ${f.status === "active" ? "bg-success/15 text-success" : "bg-surface-2 text-dim"}`}>{f.status}</span>
              </div>
              <div className="mt-3 text-xs text-dim">{f.graph?.nodes?.length ?? 0} steps · updated {new Date(f.updated_at).toLocaleDateString()}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
