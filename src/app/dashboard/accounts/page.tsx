import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { DisconnectButton } from "./_disconnect";

type Account = {
  id: string;
  username: string | null;
  ig_user_id: string;
  webhook_subscribed: boolean;
  token_expires_at: string | null;
};

const IG_GRADIENT = "linear-gradient(135deg,#feda75,#fa7e1e,#d62976,#962fbf,#4f5bd5)";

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
      <h1 className="text-2xl font-bold">Instagram</h1>
      <p className="mt-1 text-sm text-dim">Connect the accounts you want to automate.</p>

      {connected && <p className="mt-4 rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">Account connected 🎉</p>}
      {error && <p className="mt-4 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</p>}

      {accounts.length === 0 ? (
        // ---- clean empty state ----
        <div className="card mt-6 flex flex-col items-center gap-4 px-6 py-12 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl text-white" style={{ background: IG_GRADIENT }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-8 w-8">
              <rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
            </svg>
          </span>
          <div>
            <h2 className="text-lg font-semibold">Connect your Instagram</h2>
            <p className="mx-auto mt-1 max-w-xs text-sm text-dim">
              Use an Instagram Professional (Business or Creator) account to start auto-replying to comments.
            </p>
          </div>
          <a href="/api/instagram/connect" className="btn w-full max-w-xs text-white sm:w-auto" style={{ background: IG_GRADIENT }}>
            Connect Instagram
          </a>
        </div>
      ) : (
        // ---- account list ----
        <div className="mt-6 space-y-3">
          {accounts.map((a) => (
            <div key={a.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-white" style={{ background: IG_GRADIENT }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5">
                    <rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
                  </svg>
                </span>
                <div className="min-w-0">
                  <div className="truncate font-semibold">@{a.username ?? a.ig_user_id}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-dim">
                    <span className={`pill ${a.webhook_subscribed ? "bg-success/15 text-success" : "bg-warn/15 text-warn"}`}>
                      {a.webhook_subscribed ? "Active" : "Action needed"}
                    </span>
                    {a.token_expires_at && <span>renews {new Date(a.token_expires_at).toLocaleDateString()}</span>}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 border-t border-border pt-3 sm:border-0 sm:pt-0">
                <DisconnectButton id={a.id} username={a.username ?? a.ig_user_id} />
              </div>
            </div>
          ))}

          <a href="/api/instagram/connect" className="btn btn-ghost w-full">+ Connect another account</a>
        </div>
      )}
    </div>
  );
}
