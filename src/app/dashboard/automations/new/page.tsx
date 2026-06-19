import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOrgMedia } from "@/lib/media";
import { createAutomation } from "../actions";
import { AutomationForm } from "../_form";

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

  const media = await getOrgMedia();

  return (
    <div className="max-w-2xl">
      <h1 className="text-2xl font-bold text-neutral-900">New automation</h1>
      {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
      <AutomationForm action={createAutomation} accounts={accounts} media={media} submitLabel="Create automation" />
      <p className="mt-3 text-xs text-neutral-400">New automations start paused — activate from the list when ready.</p>
    </div>
  );
}
