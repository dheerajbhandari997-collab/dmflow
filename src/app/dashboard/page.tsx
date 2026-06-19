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
      <h1 className="text-2xl font-bold text-neutral-900">Overview</h1>
      <p className="mt-1 text-sm text-neutral-500">Workspace: {org.name}</p>

      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-neutral-200 bg-white p-5">
            <div className="text-3xl font-bold text-neutral-900">{s.value}</div>
            <div className="mt-1 text-sm text-neutral-500">{s.label}</div>
          </div>
        ))}
      </div>

      {(accounts ?? 0) === 0 && (
        <div className="mt-6 rounded-2xl border border-indigo-200 bg-indigo-50 p-6">
          <h2 className="font-semibold text-indigo-900">Connect your Instagram</h2>
          <p className="mt-1 text-sm text-indigo-700">
            Link an Instagram Professional account to start building comment-to-DM automations.
          </p>
          <Link href="/dashboard/accounts"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            Connect Instagram
          </Link>
        </div>
      )}
    </div>
  );
}
