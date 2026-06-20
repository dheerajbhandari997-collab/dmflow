import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Admin · DMFlow" };
export const dynamic = "force-dynamic";

type LogRow = { org_id: string | null; status: string | null; error: string | null };
type Org = { id: string; name: string };

const notEligible = (e: string | null) => !!e && (e.includes("2534025") || e.includes("2534014"));

function Stat({ label, value, tone }: { label: string; value: number | string; tone?: string }) {
  return (
    <div className="card p-4">
      <div className={`text-2xl font-bold ${tone ?? ""}`}>{value}</div>
      <div className="mt-1 text-xs text-dim">{label}</div>
    </div>
  );
}

export default async function AdminPage() {
  await requireAdmin();
  const admin = createAdminClient();

  const count = async (table: string) =>
    (await admin.from(table).select("*", { count: "exact", head: true })).count ?? 0;

  const [orgsRes, logRes, orgCount, memberCount, igCount, autoCount, contactCount] = await Promise.all([
    admin.from("organizations").select("id, name"),
    admin.from("message_log").select("org_id, status, error").limit(100000),
    count("organizations"),
    count("memberships"),
    count("instagram_accounts"),
    count("automations"),
    count("contacts"),
  ]);

  const orgs = (orgsRes.data ?? []) as Org[];
  const logs = (logRes.data ?? []) as LogRow[];

  const sent = logs.filter((l) => l.status === "sent").length;
  const failed = logs.filter((l) => l.status === "failed").length;
  const skipped = logs.filter((l) => l.status === "skipped").length;
  const ineligible = logs.filter((l) => l.status === "failed" && notEligible(l.error)).length;
  const otherFailed = failed - ineligible;
  const deliveryRate = sent + failed > 0 ? Math.round((sent / (sent + failed)) * 100) : 0;

  // Per-org breakdown.
  const orgName = new Map(orgs.map((o) => [o.id, o.name]));
  const perOrg = new Map<string, { sent: number; failed: number }>();
  for (const l of logs) {
    if (!l.org_id) continue;
    const row = perOrg.get(l.org_id) ?? { sent: 0, failed: 0 };
    if (l.status === "sent") row.sent++;
    else if (l.status === "failed") row.failed++;
    perOrg.set(l.org_id, row);
  }
  const orgRows = [...perOrg.entries()]
    .map(([id, v]) => ({ name: orgName.get(id) ?? id.slice(0, 8), ...v }))
    .sort((a, b) => b.sent - a.sent);

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Admin</h1>
        <span className="pill bg-accent/15 text-accent">platform-wide</span>
      </div>

      <h2 className="mt-6 text-sm font-semibold text-dim">Accounts</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="Organizations" value={orgCount} />
        <Stat label="Members" value={memberCount} />
        <Stat label="Instagram accounts" value={igCount} />
        <Stat label="Automations" value={autoCount} />
        <Stat label="Contacts" value={contactCount} />
      </div>

      <h2 className="mt-8 text-sm font-semibold text-dim">DM delivery</h2>
      <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="DMs sent" value={sent} tone="text-success" />
        <Stat label="Failed" value={failed} tone="text-danger" />
        <Stat label="Not eligible (IG)" value={ineligible} tone="text-warn" />
        <Stat label="Other failures" value={otherFailed} tone="text-danger" />
        <Stat label="Skipped" value={skipped} tone="text-dim" />
      </div>
      <div className="mt-3">
        <Stat label="Delivery rate (sent ÷ attempted)" value={`${deliveryRate}%`} tone={deliveryRate >= 50 ? "text-success" : "text-warn"} />
      </div>

      <h2 className="mt-8 text-sm font-semibold text-dim">Per organization</h2>
      <div className="mt-2 card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-border text-left text-xs text-dim">
            <tr>
              <th className="px-4 py-2 font-medium">Organization</th>
              <th className="px-4 py-2 text-right font-medium">Sent</th>
              <th className="px-4 py-2 text-right font-medium">Failed</th>
            </tr>
          </thead>
          <tbody>
            {orgRows.length === 0 && (
              <tr><td colSpan={3} className="px-4 py-6 text-center text-dim">No activity yet.</td></tr>
            )}
            {orgRows.map((o, i) => (
              <tr key={i} className="border-b border-border/50 last:border-0">
                <td className="px-4 py-2 font-medium">{o.name}</td>
                <td className="px-4 py-2 text-right text-success">{o.sent}</td>
                <td className="px-4 py-2 text-right text-danger">{o.failed}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
