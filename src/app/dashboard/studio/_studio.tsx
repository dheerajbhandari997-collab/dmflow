"use client";

import { useState } from "react";
import { generate } from "./actions";
import type { StudioOutput } from "@/lib/studio";

const TONES = ["punchy", "luxury", "playful", "professional", "bold"];

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button"
      onClick={() => { navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1200); }}
      className="flex-none rounded-md px-2 py-1 text-[11px] font-medium text-dim hover:bg-surface-2 hover:text-accent">
      {done ? "Copied ✓" : "Copy"}
    </button>
  );
}

function Section({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold">{title}</h3>
        <Copy text={items.join("\n")} />
      </div>
      <ul className="space-y-1.5">
        {items.map((t, i) => (
          <li key={i} className="flex items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-surface-2">
            <span className="flex-1">{t}</span>
            <Copy text={t} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Studio() {
  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [tone, setTone] = useState("punchy");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [out, setOut] = useState<StudioOutput | null>(null);

  async function run() {
    setLoading(true); setError(""); setOut(null);
    const res = await generate({ topic, audience: audience || undefined, tone });
    setLoading(false);
    if (res.ok) setOut(res.data); else setError(res.error);
  }

  return (
    <div className="space-y-6">
      <div className="card space-y-3 p-5">
        <div>
          <label className="label">What&rsquo;s the post about? (product, topic, announcement)</label>
          <input value={topic} onChange={(e) => setTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !loading && run()}
            className="input" placeholder="e.g. matte lipstick launch — long-wear, 6 shades, ₹499" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Audience (optional)</label>
            <input value={audience} onChange={(e) => setAudience(e.target.value)} className="input" placeholder="e.g. Gen-Z, budget beauty buyers" />
          </div>
          <div>
            <label className="label">Tone</label>
            <select value={tone} onChange={(e) => setTone(e.target.value)} className="input">
              {TONES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>
        </div>
        <button onClick={run} disabled={loading || !topic.trim()} className="btn btn-primary w-full sm:w-auto">
          {loading ? <><span className="spinner" /> Generating…</> : "✨ Generate content"}
        </button>
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>

      {loading && <div className="card p-8 text-center text-sm text-dim">Writing hooks, captions, hashtags, a reel script and offers…</div>}

      {out && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Section title="🎬 Reel hooks" items={out.hooks} />
          <Section title="📝 Captions" items={out.captions} />
          {out.script && (
            <div className="card p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold">🎥 Reel script</h3>
                <Copy text={out.script} />
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{out.script}</p>
            </div>
          )}
          <Section title="🎯 Offer ideas" items={out.offers} />
          {out.hashtags.length > 0 && (
            <div className="card p-4 lg:col-span-2">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="text-sm font-semibold"># Hashtags</h3>
                <Copy text={out.hashtags.map((h) => "#" + h).join(" ")} />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {out.hashtags.map((h, i) => <span key={i} className="pill bg-accent/12 text-accent">#{h}</span>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
