import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export default async function DashboardPage() {
  const org = await requireOrg();
  const supabase = await createClient();

  const [{ count: accounts }, { count: automations }, { count: dms }] = await Promise.all([
    supabase.from("instagram_accounts").select("*", { count: "exact", head: true }),
    supabase.from("automations").select("*", { count: "exact", head: true }),
    supabase.from("message_log").select("*", { count: "exact", head: true }).eq("status", "sent"),
  ]);

  const stats = [
    { label: "Instagram accounts", value: accounts ?? 0 },
    { label: "Automations", value: automations ?? 0 },
    { label: "DMs sent", value: dms ?? 0 },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold">Overview</h1>
      <p className="mt-1 text-sm text-dim">{org.name}</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="card p-5">
            <div className="bg-gradient-to-br from-text to-dim bg-clip-text text-3xl font-bold text-transparent">{s.value}</div>
            <div className="mt-1 text-sm text-dim">{s.label}</div>
          </div>
        ))}
      </div>

      {(accounts ?? 0) === 0 && (
        <div className="card mt-6 overflow-hidden p-6">
          <div className="pointer-events-none absolute" />
          <h2 className="font-semibold">Connect your Instagram</h2>
          <p className="mt-1 text-sm text-dim">
            Link an Instagram Professional account to start building comment-to-DM automations.
          </p>
          <Link href="/dashboard/accounts" className="btn btn-primary mt-4">Connect Instagram</Link>
        </div>
      )}
    </div>
  );
}
