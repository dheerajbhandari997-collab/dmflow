import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

type Account = {
  id: string;
  username: string | null;
  ig_user_id: string;
  webhook_subscribed: boolean;
  token_expires_at: string | null;
};

export default async function AccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ connected?: string; error?: string }>;
}) {
  await requireOrg();
  const { connected, error } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("instagram_accounts")
    .select("id, username, ig_user_id, webhook_subscribed, token_expires_at")
    .order("created_at");
  const accounts = (data ?? []) as Account[];

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-neutral-900">Instagram accounts</h1>
        <a href="/api/instagram/connect"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          Connect Instagram
        </a>
      </div>

      {connected && (
        <p className="mt-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">Account connected 🎉</p>
      )}
      {error && (
        <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>
      )}

      <div className="mt-6 space-y-3">
        {accounts.length === 0 && (
          <p className="text-sm text-neutral-500">
            No accounts yet. Connect an Instagram Professional (Business/Creator) account to begin.
          </p>
        )}
        {accounts.map((a) => (
          <div key={a.id} className="flex items-center justify-between rounded-2xl border border-neutral-200 bg-white p-4">
            <div>
              <div className="font-semibold text-neutral-900">@{a.username ?? a.ig_user_id}</div>
              <div className="mt-0.5 text-xs text-neutral-500">
                {a.webhook_subscribed ? "Webhooks active" : "Webhooks not subscribed"}
                {a.token_expires_at && ` · token renews ${new Date(a.token_expires_at).toLocaleDateString()}`}
              </div>
            </div>
            <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${a.webhook_subscribed ? "bg-green-100 text-green-700" : "bg-amber-100 text-amber-700"}`}>
              {a.webhook_subscribed ? "Connected" : "Action needed"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
