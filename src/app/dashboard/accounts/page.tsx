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
        <h1 className="text-2xl font-bold">Instagram accounts</h1>
        <a href="/api/instagram/connect" className="btn btn-primary">Connect</a>
      </div>

      {connected && <p className="mt-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">Account connected 🎉</p>}
      {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      <div className="mt-6 space-y-3">
        {accounts.length === 0 && (
          <div className="card flex flex-col items-center gap-3 p-10 text-center">
            <div className="text-sm text-dim">No accounts yet — connect an Instagram Professional (Business/Creator) account.</div>
            <a href="/api/instagram/connect" className="btn btn-primary">Connect Instagram</a>
          </div>
        )}
        {accounts.map((a) => (
          <div key={a.id} className="card flex items-center justify-between p-4">
            <div className="flex items-center gap-3">
              <span className="h-9 w-9 rounded-full" style={{ background: "linear-gradient(135deg,#8b7cff,#e879f9)" }} />
              <div>
                <div className="font-semibold">@{a.username ?? a.ig_user_id}</div>
                <div className="mt-0.5 text-xs text-dim">
                  {a.webhook_subscribed ? "Webhooks active" : "Webhooks not subscribed"}
                  {a.token_expires_at && ` · renews ${new Date(a.token_expires_at).toLocaleDateString()}`}
                </div>
              </div>
            </div>
            <span className={`pill ${a.webhook_subscribed ? "bg-success/15 text-success" : "bg-warn/15 text-warn"}`}>
              {a.webhook_subscribed ? "Connected" : "Action needed"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
