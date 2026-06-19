import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAutomation } from "../actions";

const field = "w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-indigo-500";
const label = "block text-sm font-medium text-neutral-700";

export default async function NewAutomationPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireOrg();
  const { error } = await searchParams;
  const supabase = await createClient();
  const { data: accounts } = await supabase.from("instagram_accounts").select("id, username, ig_user_id");

  if (!accounts || accounts.length === 0) {
    return (
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">New automation</h1>
        <p className="mt-4 text-sm text-neutral-600">
          Connect an Instagram account first.{" "}
          <Link href="/dashboard/accounts" className="font-medium text-indigo-600 hover:underline">Go to Instagram</Link>
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-neutral-900">New automation</h1>
      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      <form action={createAutomation} className="mt-6 space-y-5">
        <div>
          <label className={label}>Name</label>
          <input name="name" className={field} placeholder="e.g. Lipstick link" />
        </div>

        <div>
          <label className={label}>Instagram account</label>
          <select name="ig_account_id" className={field}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>@{a.username ?? a.ig_user_id}</option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Applies to</label>
            <select name="media_scope" className={field}>
              <option value="any">Any post / reel</option>
              <option value="specific">A specific post</option>
            </select>
          </div>
          <div>
            <label className={label}>Media ID (if specific)</label>
            <input name="media_id" className={field} placeholder="optional" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label}>Trigger when comment</label>
            <select name="keyword_mode" className={field}>
              <option value="any">is anything</option>
              <option value="contains">contains keyword</option>
              <option value="exact">exactly matches</option>
            </select>
          </div>
          <div>
            <label className={label}>Keywords (comma-separated)</label>
            <input name="keywords" className={field} placeholder="link, price, want" />
          </div>
        </div>

        <div>
          <label className={label}>DM message</label>
          <textarea name="body" rows={4} className={field} placeholder="Hey! Here's the link you asked for 💕" />
        </div>

        <div>
          <label className={label}>Buttons / links (one per line: Label | https://url)</label>
          <textarea name="buttons" rows={2} className={field} placeholder="Shop now | https://yourstore.com/product" />
        </div>

        <div>
          <label className={label}>Public comment reply (optional)</label>
          <input name="public_reply_text" className={field} placeholder="Sent you a DM 💌" />
        </div>

        <div className="flex gap-3">
          <button type="submit"
            className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            Create automation
          </button>
          <Link href="/dashboard/automations"
            className="rounded-lg border border-neutral-300 px-5 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
            Cancel
          </Link>
        </div>
        <p className="text-xs text-neutral-400">New automations start paused — activate from the list when ready.</p>
      </form>
    </div>
  );
}
