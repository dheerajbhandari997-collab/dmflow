import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOut, updatePassword, updateEmail } from "@/app/auth/actions";
import { SubmitButton } from "@/app/_components/submit-button";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ pw?: string; emailsent?: string; error?: string }>;
}) {
  const org = await requireOrg();
  const { pw, emailsent, error } = await searchParams;
  const supabase = await createClient();
  const [{ data: sub }, { data: auth }] = await Promise.all([
    supabase.from("subscriptions").select("plan, status").eq("org_id", org.id).maybeSingle(),
    supabase.auth.getUser(),
  ]);
  const email = auth.user?.email ?? "";

  return (
    <div className="max-w-xl">
      <h1 className="text-2xl font-bold">Settings</h1>

      {pw && <p className="mt-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">Password updated ✓</p>}
      {emailsent && <p className="mt-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">Confirmation sent to your new email — open it to finish the change.</p>}
      {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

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
        <div className="text-sm font-semibold">Change email</div>
        <p className="mt-1 text-xs text-dim">Current: {email || "—"}</p>
        <form action={updateEmail} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input name="email" type="email" required placeholder="New email" className="input" />
          <SubmitButton className="btn btn-ghost shrink-0" pendingText="Sending…">Update</SubmitButton>
        </form>
      </div>

      <div className="card mt-4 p-5">
        <div className="text-sm font-semibold">Change password</div>
        <form action={updatePassword} className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input name="password" type="password" minLength={8} required placeholder="New password (8+ chars)" className="input" />
          <SubmitButton className="btn btn-ghost shrink-0" pendingText="Saving…">Update</SubmitButton>
        </form>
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
