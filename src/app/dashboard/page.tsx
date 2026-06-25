import Link from "next/link";
import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getOrgMedia, type MediaItem } from "@/lib/media";
import { KpiCard, Section, DayBars, StatBar, relativeTime, ic } from "./_ui";

export const dynamic = "force-dynamic";

type Log = { status: string | null; error: string | null; sent_at: string | null; media_id: string | null; automation_id: string | null };
type Auto = { id: string; name: string; status: string };

// Failures caused by Instagram's recipient-side limits (private account, closed DMs,
// non-follower) — NOT a problem with the product, so we don't surface these as failures.
const notEligible = (e: string | null) =>
  !!e && (e.includes("2534025") || e.includes("2534014") || e.includes("1545133") || e.includes("1545041"));
const dayKey = (d: Date) => d.toISOString().slice(0, 10);

export default async function DashboardPage() {
  const org = await requireOrg();
  const supabase = await createClient();

  const [{ count: accounts }, autosRes, logsRes, contactsRes, linksRes] = await Promise.all([
    supabase.from("instagram_accounts").select("*", { count: "exact", head: true }),
    supabase.from("automations").select("id, name, status"),
    supabase.from("message_log").select("status, error, sent_at, media_id, automation_id").order("sent_at", { ascending: false }).limit(20000),
    supabase.from("contacts").select("created_at"),
    supabase.from("tracked_links").select("automation_id, clicks"),
  ]);

  const autos = (autosRes.data ?? []) as Auto[];
  const logs = (logsRes.data ?? []) as Log[];
  const contacts = (contactsRes.data ?? []) as { created_at: string | null }[];

  const sent = logs.filter((l) => l.status === "sent").length;
  const failed = logs.filter((l) => l.status === "failed").length;
  const ineligible = logs.filter((l) => l.status === "failed" && notEligible(l.error)).length;
  const otherFailed = failed - ineligible;
  const clicks = (linksRes.data ?? []).reduce((n, l) => n + ((l.clicks as number) ?? 0), 0);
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
  const clicksByAuto = new Map<string, number>();
  for (const l of linksRes.data ?? []) {
    const aid = (l as { automation_id: string | null }).automation_id;
    if (!aid) continue;
    clicksByAuto.set(aid, (clicksByAuto.get(aid) ?? 0) + ((l as { clicks: number | null }).clicks ?? 0));
  }
  const perAuto = new Map<string, { sent: number }>();
  for (const l of logs) {
    if (!l.automation_id || l.status !== "sent") continue;
    const s = perAuto.get(l.automation_id) ?? { sent: 0 };
    s.sent++;
    perAuto.set(l.automation_id, s);
  }
  const autoRows = [...perAuto.entries()].map(([id, v]) => ({ name: autoName.get(id) ?? "—", sent: v.sent, clicks: clicksByAuto.get(id) ?? 0 })).sort((a, b) => b.sent - a.sent).slice(0, 6);
  const maxAutoSent = Math.max(1, ...autoRows.map((a) => a.sent));

  // Only show real activity — never surface Instagram's recipient-side blocks as "failures".
  const recent = logs.filter((l) => l.status === "sent" || (l.status === "failed" && !notEligible(l.error))).slice(0, 8);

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
      <div className="hero flex flex-wrap items-center justify-between gap-4 p-6 sm:p-7">
        <div>
          <h1 className="text-2xl font-bold sm:text-[28px]">Welcome back 👋</h1>
          <p className="mt-1 text-sm text-white/80">Here&rsquo;s how <span className="font-semibold text-white">{org.name}</span> is performing.</p>
        </div>
        <Link href="/dashboard/automations/new" className="btn bg-white px-5 font-semibold text-accent shadow-sm hover:bg-white/90">+ New automation</Link>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="DMs sent" value={sent.toLocaleString()} icon={ic.send} chipClass="bg-accent/12 text-accent"
          sub={<span className={trend >= 0 ? "text-success" : "text-danger"}>{trend >= 0 ? "▲" : "▼"} {Math.abs(trend)}% vs prev 7d</span>} />
        <KpiCard label="Link taps" value={clicks.toLocaleString()} icon={ic.rate} chipClass="bg-success/12 text-success"
          sub={sent > 0 && clicks > 0 ? `${Math.round((clicks / sent) * 100)}% of DMs tapped` : "from your DMs"} />
        <KpiCard label="Contacts" value={contacts.length.toLocaleString()} icon={ic.users} chipClass="bg-pink/12 text-pink" sub={`+${new7} this week`} />
        <KpiCard label="Active automations" value={activeAutos} icon={ic.bolt} chipClass="bg-accent/12 text-accent" sub={`${autos.length} total`} />
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Section title="DMs sent — last 14 days">
          <DayBars data={days} />
        </Section>
        <Section title="Your results">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-3xl font-extrabold text-success">{sent.toLocaleString()}</div>
              <div className="text-xs text-dim">DMs delivered</div>
            </div>
            <div className="text-right">
              <div className="text-3xl font-extrabold text-accent">{clicks.toLocaleString()}</div>
              <div className="text-xs text-dim">link taps</div>
            </div>
          </div>
          <div className="mt-4"><StatBar label="Click-through rate" value={clicks} total={sent || 1} color="bg-accent" /></div>
          {ineligible + otherFailed > 0 && (
            <p className="mt-4 rounded-lg bg-surface-2/60 px-3 py-2 text-[11px] leading-snug text-dim">
              ℹ️ Instagram couldn&rsquo;t deliver to {(ineligible + otherFailed).toLocaleString()} {ineligible + otherFailed === 1 ? "person" : "people"} (private accounts or closed DMs). That&rsquo;s an Instagram limit that affects every tool — turn on <span className="font-medium text-text">Recover blocked DMs</span> to point them to your bio link.
            </p>
          )}
        </Section>
      </div>

      {/* Top posts + per-automation */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Top posts by DMs">
          {topPosts.length === 0 ? <p className="text-sm text-dim">No DMs sent yet.</p> : (
            <div className="space-y-2.5">
              {topPosts.map(({ id, n, media }, i) => (
                <a key={id} href={media?.permalink ?? "#"} target={media?.permalink ? "_blank" : undefined} rel="noreferrer"
                  className="flex w-full min-w-0 items-center gap-3 overflow-hidden rounded-xl p-1.5 transition-colors hover:bg-surface-2">
                  <span className="relative h-11 w-11 flex-none overflow-hidden rounded-lg bg-surface-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {media?.imageUrl ? <img src={media.imageUrl} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-[9px] text-dim">post</span>}
                    <span className="absolute -left-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-white ring-2 ring-surface">{i + 1}</span>
                  </span>
                  <div className="min-w-0 flex-1 overflow-hidden">
                    <div className="truncate text-sm font-medium">{media?.caption || `Post …${id.slice(-8)}`}</div>
                    {media && <div className="text-[11px] text-dim">❤ {media.likeCount ?? "–"} · 💬 {media.commentsCount ?? "–"}</div>}
                  </div>
                  <div className="flex-none text-right"><div className="text-sm font-bold text-accent">{n}</div><div className="text-[10px] text-dim">DMs</div></div>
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
                    <span className="text-xs text-dim"><span className="font-semibold text-success">{a.sent}</span> sent{a.clicks > 0 && <span className="ml-2 font-semibold text-accent">🔗 {a.clicks}</span>}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-success" style={{ width: `${(a.sent / maxAutoSent) * 100}%` }} />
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
              const tone = l.status === "sent" ? "text-success" : l.status === "failed" ? "text-danger" : "text-dim";
              const label = l.status === "sent" ? "DM delivered" : l.status === "failed" ? "DM failed" : "Skipped";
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
