import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { SubmitButton } from "@/app/_components/submit-button";
import { KpiCard, relativeTime } from "../_ui";
import { saveAiSettings } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "AI Assistant · DMFlow" };

type Settings = {
  enabled: boolean; tone: string | null; language: string | null;
  emojis: boolean; products: string | null; custom_instructions: string | null;
  test_senders: string[] | null;
};
type AiMsg = { intent: string | null; ai_reply: string | null; escalated: boolean; status: string; created_at: string; inbound_text: string | null };

const TONES = [["friendly", "Friendly"], ["professional", "Professional"], ["playful", "Playful"], ["luxury", "Luxury / premium"]];
const LANGS = [["auto", "Match the customer"], ["en", "English"], ["hi", "Hindi"], ["hinglish", "Hinglish"]];

export default async function AiPage({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireOrg();
  const { saved } = await searchParams;
  const supabase = await createClient();
  const [{ data: s }, { data: msgs }] = await Promise.all([
    supabase.from("ai_settings").select("enabled, tone, language, emojis, products, custom_instructions, test_senders").maybeSingle(),
    supabase.from("ai_messages").select("intent, ai_reply, escalated, status, created_at, inbound_text").order("created_at", { ascending: false }).limit(8),
  ]);
  const cfg = (s ?? { enabled: false, tone: "friendly", language: "auto", emojis: true, products: "", custom_instructions: "", test_senders: [] }) as Settings;
  const recent = (msgs ?? []) as AiMsg[];
  const keyMissing = !process.env.AI_API_KEY;

  const sent = recent.filter((m) => m.status === "sent").length;
  const escalated = recent.filter((m) => m.escalated).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold sm:text-[28px]">AI Assistant</h1>
        <p className="mt-0.5 text-sm text-dim">Auto-reply to incoming DMs (&ldquo;price?&rdquo;, &ldquo;available?&rdquo;, &ldquo;delivery?&rdquo;) in your brand voice — 24/7.</p>
      </div>

      {keyMissing && (
        <div className="card border-warn/40 bg-warn/5 p-4">
          <div className="text-sm font-semibold text-warn">⚠ Setup needed: AI API key</div>
          <p className="mt-1 text-xs text-dim">The AI assistant needs an <code className="rounded bg-surface-2 px-1">AI_API_KEY</code> (Groq / OpenRouter / OpenAI) in the server&rsquo;s <code className="rounded bg-surface-2 px-1">.env.local</code>. Add it and restart the worker, then enable below.</p>
        </div>
      )}
      {saved !== undefined && (
        <p className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">Settings saved.</p>
      )}

      <div className="grid grid-cols-3 gap-3">
        <KpiCard label="Status" value={cfg.enabled ? "On" : "Off"} tone={cfg.enabled ? "text-success" : "text-dim"} />
        <KpiCard label="Replies (recent)" value={sent} />
        <KpiCard label="Escalated" value={escalated} tone={escalated ? "text-warn" : undefined} />
      </div>

      <form action={async (fd) => { "use server"; await saveAiSettings(fd); const { redirect } = await import("next/navigation"); redirect("/dashboard/ai?saved"); }} className="space-y-4">
        <div className="card p-5">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <div className="font-semibold">Enable AI auto-replies</div>
              <div className="text-xs text-dim">When on, new DMs get an instant AI reply. Turn off anytime.</div>
            </div>
            <input type="checkbox" name="enabled" defaultChecked={cfg.enabled} className="h-5 w-9 accent-[var(--color-accent)]" />
          </label>
          <div className="mt-4 border-t border-border/60 pt-4">
            <label className="label">Restrict to usernames (testing)</label>
            <input name="test_senders" defaultValue={(cfg.test_senders ?? []).join(", ")} className="input" placeholder="e.g. mrdheerajs, myteammate" />
            <p className="mt-1 text-xs text-dim">Comma-separated. When set, the AI <b>only</b> replies to these Instagram usernames — everyone else is ignored. Leave empty to reply to all customers.</p>
          </div>
        </div>

        <div className="card space-y-4 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">Tone</label>
              <select name="tone" defaultValue={cfg.tone ?? "friendly"} className="input">
                {TONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Reply language</label>
              <select name="language" defaultValue={cfg.language ?? "auto"} className="input">
                {LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="emojis" defaultChecked={cfg.emojis ?? true} className="accent-[var(--color-accent)]" />
            Use emojis in replies
          </label>
        </div>

        <div className="card p-5">
          <label className="label">Products, prices &amp; offers</label>
          <p className="mb-2 text-xs text-dim">The AI answers from this. Be specific — it will never invent prices or stock not listed here.</p>
          <textarea name="products" rows={5} defaultValue={cfg.products ?? ""} className="input"
            placeholder={"Matte Lipstick — ₹499 (shades: Ruby, Nude, Coral)\nLip Combo (3 pack) — ₹1199\nShipping: ₹49, free over ₹999, delivered in 3–5 days\nCOD available"} />
        </div>

        <div className="card p-5">
          <label className="label">Brand rules (optional)</label>
          <textarea name="custom_instructions" rows={3} defaultValue={cfg.custom_instructions ?? ""} className="input"
            placeholder={"Always offer the combo when someone asks about a single lipstick.\nNever discount below ₹399.\nFor wholesale enquiries, ask them to DM 'wholesale'."} />
        </div>

        <SubmitButton className="btn btn-primary" pendingText="Saving…">Save settings</SubmitButton>
      </form>

      {recent.length > 0 && (
        <div className="card p-5">
          <h2 className="mb-3 text-sm font-semibold">Recent AI replies</h2>
          <div className="divide-y divide-border/60">
            {recent.map((m, i) => (
              <div key={i} className="py-2.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    {m.intent && <span className="pill bg-accent/12 text-accent">{m.intent}</span>}
                    {m.escalated && <span className="pill bg-warn/15 text-warn">escalated</span>}
                    {m.status !== "sent" && <span className="pill bg-danger/15 text-danger">{m.status}</span>}
                  </span>
                  <span className="text-xs text-dim">{relativeTime(m.created_at)}</span>
                </div>
                {m.inbound_text && <p className="mt-1 truncate text-xs text-dim">“{m.inbound_text}”</p>}
                {m.ai_reply && <p className="mt-0.5 truncate text-sm">{m.ai_reply}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
