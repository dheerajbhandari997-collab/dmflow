import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/app/auth/actions";

export default async function SettingsPage() {
  const org = await requireOrg();
  const supabase = await createClient();
  const { data: sub } = await supabase
    .from("subscriptions")
    .select("plan, status")
    .eq("org_id", org.id)
    .maybeSingle();

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold">Settings</h1>

      <div className="card mt-6 p-5">
        <div className="text-sm font-semibold">Workspace</div>
        <div className="mt-3 flex items-center justify-between text-sm">
          <span className="text-dim">Name</span>
          <span>{org.name}</span>
        </div>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="text-dim">Plan</span>
          <span className="pill bg-accent/15 text-accent">{sub?.plan ?? "free"}</span>
        </div>
      </div>

      <div className="card mt-4 p-5">
        <div className="text-sm font-semibold">Account</div>
        <p className="mt-1 text-xs text-dim">Sign out of DMFlow on this device.</p>
        <form action={signOut} className="mt-3">
          <button type="submit" className="btn btn-ghost">Sign out</button>
        </form>
      </div>
    </div>
  );
}
