import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOrgMedia, type MediaItem } from "@/lib/media";
import { KpiCard, Section, DayBars, StatBar, relativeTime, ic } from "./_ui";

export const dynamic = "force-dynamic";

type Log = { status: string | null; error: string | null; sent_at: string | null; media_id: string | null; automation_id: string | null };
type Auto = { id: string; name: string; status: string };

const notEligible = (e: string | null) => !!e && (e.includes("2534025") || e.includes("2534014"));
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export default async function DashboardPage() {
  const org = await requireOrg();
  const supabase = await createClient();

  const [{ count: accounts }, autosRes, logsRes, contactsRes] = await Promise.all([
    supabase.from("instagram_accounts").select("*", { count: "exact", head: true }),
    supabase.from("automations").select("id, name, status"),
    supabase.from("message_log").select("status, error, sent_at, media_id, automation_id").order("sent_at", { ascending: false }).limit(20000),
    supabase.from("contacts").select("created_at"),
  ]);

  const autos = (autosRes.data ?? []) as Auto[];
  const logs = (logsRes.data ?? []) as Log[];
  const contacts = (contactsRes.data ?? []) as { created_at: string | null }[];

  const sent = logs.filter((l) => l.status === "sent").length;
  const failed = logs.filter((l) => l.status === "failed").length;
  const skipped = logs.filter((l) => l.status === "skipped").length;
  const ineligible = logs.filter((l) => l.status === "failed" && notEligible(l.error)).length;
  const otherFailed = failed - ineligible;
  const deliveryRate = sent + failed > 0 ? Math.round((sent / (sent + failed)) * 100) : 0;
  const activeAutos = autos.filter((a) => a.status === "active").length;

  // 14-day sends time series.
  const days: { label: string; full: string; value: number }[] = [];
  const buckets = new Map<string, number>();
  for (const l of logs) if (l.status === "sent" && l.sent_at) buckets.set(dayKey(new Date(l.sent_at)), (buckets.get(dayKey(new Date(l.sent_at))) ?? 0) + 1);
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400000);
    days.push({ label: d.toLocaleDateString(undefined, { day: "numeric" }), full: d.toLocaleDateString(undefined, { month: "short", day: "numeric" }), value: buckets.get(dayKey(d)) ?? 0 });
  }
  const sent7 = days.slice(7).reduce((a, b) => a + b.value, 0);
  const sentPrev7 = days.slice(0, 7).reduce((a, b) => a + b.value, 0);
  const trend = sentPrev7 > 0 ? Math.round(((sent7 - sentPrev7) / sentPrev7) * 100) : sent7 > 0 ? 100 : 0;

  // Contacts: total + new in 7 days.
  const new7 = contacts.filter((c) => c.created_at && Date.now() - new Date(c.created_at).getTime() < 7 * 86400000).length;

  // Top posts by DMs sent — enrich with thumbnails/captions where available.
  const byPost = new Map<string, number>();
  for (const l of logs) if (l.status === "sent" && l.media_id) byPost.set(l.media_id, (byPost.get(l.media_id) ?? 0) + 1);
  const topPostIds = [...byPost.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  let mediaById = new Map<string, MediaItem>();
  if (topPostIds.length) {
    try {
      const media = await getOrgMedia();
      mediaById = new Map(media.map((m) => [m.id, m]));
    } catch { /* IG fetch optional */ }
  }
  const topPosts = topPostIds.map(([id, n]) => ({ id, n, media: mediaById.get(id) }));

  // Per-automation performance.
  const autoName = new Map(autos.map((a) => [a.id, a.name]));
  const perAuto = new Map<string, { sent: number; failed: number }>();
  for (const l of logs) {
    if (!l.automation_id) continue;
    const s = perAuto.get(l.automation_id) ?? { sent: 0, failed: 0 };
    if (l.status === "sent") s.sent++; else if (l.status === "failed") s.failed++;
    perAuto.set(l.automation_id, s);
  }
  const autoRows = [...perAuto.entries()].map(([id, v]) => ({ name: autoName.get(id) ?? "—", ...v })).sort((a, b) => b.sent - a.sent).slice(0, 6);

  const recent = logs.slice(0, 8);

  if ((accounts ?? 0) === 0) {
    return (
      <div>
        <h1 className="text-2xl font-bold">Overview</h1>
        <p className="mt-1 text-sm text-dim">{org.name}</p>
        <div className="card mt-6 p-8 text-center">
          <h2 className="text-lg font-semibold">Connect your Instagram to get started</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-dim">Link an Instagram Professional account to start turning comments into DMs and unlock your analytics.</p>
          <Link href="/dashboard/accounts" className="btn btn-primary mt-5">Connect Instagram</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold sm:text-[28px]">Overview</h1>
          <p className="mt-0.5 text-sm text-dim">Here&rsquo;s how <span className="font-medium text-text">{org.name}</span> is performing.</p>
        </div>
        <Link href="/dashboard/automations/new" className="btn btn-primary">+ New automation</Link>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="DMs sent" value={sent.toLocaleString()} icon={ic.send} chipClass="bg-accent/12 text-accent"
          sub={<span className={trend >= 0 ? "text-success" : "text-danger"}>{trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}% vs prev 7d</span>} />
        <KpiCard label="Delivery rate" value={`${deliveryRate}%`} icon={ic.rate} chipClass={deliveryRate >= 50 ? "bg-success/12 text-success" : "bg-warn/12 text-warn"}
          tone={deliveryRate >= 50 ? "text-success" : "text-warn"} sub={`${sent} sent · ${failed} failed`} />
        <KpiCard label="Contacts" value={contacts.length.toLocaleString()} icon={ic.users} chipClass="bg-pink/12 text-pink" sub={`+${new7} this week`} />
        <KpiCard label="Active automations" value={activeAutos} icon={ic.bolt} chipClass="bg-accent/12 text-accent" sub={`${autos.length} total`} />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Section title="DMs sent — last 14 days">
          <DayBars data={days} />
        </Section>
        <Section title="Delivery breakdown">
          <div className="space-y-3">
            <StatBar label="Delivered" value={sent} total={logs.length} color="bg-success" />
            <StatBar label="Not eligible (IG)" value={ineligible} total={logs.length} color="bg-warn" />
            <StatBar label="Other failures" value={otherFailed} total={logs.length} color="bg-danger" />
            <StatBar label="Skipped (dedupe/limits)" value={skipped} total={logs.length} color="bg-dim" />
          </div>
          <p className="mt-3 text-[11px] leading-snug text-dim">&ldquo;Not eligible&rdquo; = Instagram blocks the DM (commenter&rsquo;s message settings, reply-in-thread, or already messaged). Normal on public posts.</p>
        </Section>
      </div>

      {/* Top posts + per-automation */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Top posts by DMs">
          {topPosts.length === 0 ? <p className="text-sm text-dim">No DMs sent yet.</p> : (
            <div className="space-y-2.5">
              {topPosts.map(({ id, n, media }, i) => (
                <a key={id} href={media?.permalink ?? "#"} target={media?.permalink ? "_blank" : undefined} rel="noreferrer"
                  className="flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-surface-2">
                  <span className="relative h-11 w-11 flex-none overflow-hidden rounded-lg bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {media?.imageUrl ? <img src={media.imageUrl} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-[9px] text-dim">post</span>}
                    <span className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white ring-2 ring-surface">{i + 1}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{media?.caption || <span className="text-dim">Post …{id.slice(-8)}</span>}</span>
                    {media && <span className="text-[11px] text-dim">❤ {media.likeCount ?? "–"} · 💬 {media.commentsCount ?? "–"}</span>}
                  </span>
                  <span className="flex-none text-right"><span className="text-sm font-bold text-accent">{n}</span><span className="block text-[10px] text-dim">DMs</span></span>
                </a>
              ))}
            </div>
          )}
        </Section>
        <Section title="Automation performance">
          {autoRows.length === 0 ? <p className="text-sm text-dim">No activity yet.</p> : (
            <div className="space-y-2.5">
              {autoRows.map((a, i) => (
                <div key={i} className="text-sm">
                  <div className="flex items-center justify-between">
                    <span className="truncate font-medium">{a.name}</span>
                    <span className="text-xs text-dim"><span className="text-success">{a.sent}✓</span> {a.failed > 0 && <span className="text-danger">{a.failed}✗</span>}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-success" style={{ width: `${a.sent + a.failed > 0 ? (a.sent / (a.sent + a.failed)) * 100 : 0}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>

      {/* Recent activity */}
      <Section title="Recent activity" action={<Link href="/dashboard/contacts" className="text-xs font-medium text-accent hover:underline">View contacts →</Link>}>
        {recent.length === 0 ? <p className="text-sm text-dim">Nothing yet.</p> : (
          <div className="divide-y divide-border/60">
            {recent.map((l, i) => {
              const tone = l.status === "sent" ? "text-success" : l.status === "failed" ? (notEligible(l.error) ? "text-warn" : "text-danger") : "text-dim";
              const label = l.status === "sent" ? "DM delivered" : l.status === "failed" ? (notEligible(l.error) ? "DM not eligible" : "DM failed") : "Skipped";
              return (
                <div key={i} className="flex items-center justify-between py-2 text-sm">
                  <span className="flex items-center gap-2"><span className={`h-1.5 w-1.5 rounded-full ${tone.replace("text-", "bg-")}`} /><span className={tone}>{label}</span></span>
                  <span className="text-xs text-dim">{relativeTime(l.sent_at)}</span>
                </div>
              );
            })}
          </div>
        )}
      </Section>
    </div>
  );
}
