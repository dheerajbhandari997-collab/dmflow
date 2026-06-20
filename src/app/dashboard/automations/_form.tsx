"use client";

import Link from "next/link";
import { useState } from "react";
import type { MediaItem } from "@/lib/media";

type Account = { id: string; username: string | null; ig_user_id: string };
type Button = { label: string; url?: string; reply?: string };
export type CardDefault = { title?: string; image_url?: string | null; buttons?: Button[] };

export type AutomationDefaults = {
  id?: string;
  name?: string;
  ig_account_id?: string;
  media_scope?: string;
  media_id?: string | null;
  keyword_mode?: string;
  keywords?: string[];
  public_reply_text?: string | null;
  cards?: CardDefault[];
};

function buttonsToText(buttons: Button[] = []): string {
  return buttons.map((b) => `${b.label} | ${b.url ?? b.reply ?? ""}`).join("\n");
}

function parseBtns(raw: string): { label: string; link: boolean }[] {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const i = l.indexOf("|");
      if (i === -1) return null;
      const label = l.slice(0, i).trim();
      const value = l.slice(i + 1).trim();
      if (!label || !value) return null;
      return { label: label.slice(0, 20), link: /^https?:\/\//i.test(value) };
    })
    .filter((b): b is { label: string; link: boolean } => b !== null);
}

function CardBlock({ n, card, optional }: { n: number; card?: CardDefault; optional?: boolean }) {
  return (
    <div className="rounded-xl border border-border bg-surface-2/50 p-4 space-y-3">
      <div className="text-sm font-semibold">Card {n + 1}{optional ? " (optional)" : ""}</div>
      <div>
        <label className="label">Message / title</label>
        <textarea name={`card${n}_body`} defaultValue={card?.title ?? ""} rows={2} className="input" placeholder="Leave blank for image + buttons only" />
      </div>
      <div>
        <label className="label">Card image URL</label>
        <input name={`card${n}_image`} defaultValue={card?.image_url ?? ""} className="input" placeholder="https://…/product.jpg (optional)" />
      </div>
      <div>
        <label className="label">Buttons (one per line, up to 3)</label>
        <textarea name={`card${n}_buttons`} defaultValue={buttonsToText(card?.buttons)} rows={3} className="input"
          placeholder={"Shop on Douyinshop | https://douyinshop.in\nRemind me later | I'll remind you ⏰"} />
      </div>
    </div>
  );
}

export function AutomationForm({
  action,
  accounts,
  media,
  defaults = {},
  submitLabel,
}: {
  action: (formData: FormData) => void | Promise<void>;
  accounts: Account[];
  media: MediaItem[];
  defaults?: AutomationDefaults;
  submitLabel: string;
}) {
  const c0 = defaults.cards?.[0];
  const [body, setBody] = useState(c0?.title ?? "");
  const [image, setImage] = useState(c0?.image_url ?? "");
  const [btns, setBtns] = useState(buttonsToText(c0?.buttons));
  const [scope, setScope] = useState(defaults.media_scope ?? "any");
  const [mediaId, setMediaId] = useState(defaults.media_id ?? "");
  const [acctId, setAcctId] = useState(defaults.ig_account_id ?? accounts[0]?.id ?? "");

  const acct = accounts.find((a) => a.id === acctId);
  const post = media.find((m) => m.id === mediaId);
  const previewBtns = parseBtns(btns);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      {/* ---- form ---- */}
      <form action={action} className="space-y-5">
        {defaults.id && <input type="hidden" name="id" value={defaults.id} />}

        <div>
          <label className="label">Name</label>
          <input name="name" defaultValue={defaults.name} className="input" placeholder="e.g. Lipstick link" />
        </div>

        <div>
          <label className="label">Instagram account</label>
          <select name="ig_account_id" value={acctId} onChange={(e) => setAcctId(e.target.value)} className="input">
            {accounts.map((a) => <option key={a.id} value={a.id}>@{a.username ?? a.ig_user_id}</option>)}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Applies to</label>
            <select name="media_scope" value={scope} onChange={(e) => setScope(e.target.value)} className="input">
              <option value="any">Any post / reel</option>
              <option value="specific">A specific post</option>
            </select>
          </div>
          <div>
            <label className="label">Post (if specific)</label>
            <select name="media_id" value={mediaId} onChange={(e) => setMediaId(e.target.value)} className="input">
              <option value="">— pick a post —</option>
              {media.map((m) => <option key={m.id} value={m.id}>{m.mediaType} · {m.caption || m.permalink}</option>)}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Trigger when comment</label>
            <select name="keyword_mode" defaultValue={defaults.keyword_mode ?? "any"} className="input">
              <option value="any">is anything</option>
              <option value="contains">contains keyword</option>
              <option value="exact">exactly matches</option>
            </select>
          </div>
          <div>
            <label className="label">Keywords (comma-separated)</label>
            <input name="keywords" defaultValue={(defaults.keywords ?? []).join(", ")} className="input" placeholder="link, price, want" />
          </div>
        </div>

        <div className="space-y-3">
          <p className="text-sm font-medium">DM cards (carousel)</p>
          <p className="text-xs text-dim">
            Buttons: <code className="text-accent">Label | https://link</code> opens a link;{" "}
            <code className="text-accent">Label | text</code> sends that text when tapped.
          </p>
          {/* Card 1 is controlled to drive the live preview */}
          <div className="rounded-xl border border-border bg-surface-2/50 p-4 space-y-3">
            <div className="text-sm font-semibold">Card 1</div>
            <div>
              <label className="label">Message / title</label>
              <textarea name="card0_body" value={body} onChange={(e) => setBody(e.target.value)} rows={2} className="input" placeholder="Leave blank for image + buttons only" />
            </div>
            <div>
              <label className="label">Card image URL</label>
              <input name="card0_image" value={image} onChange={(e) => setImage(e.target.value)} className="input" placeholder="https://…/product.jpg (optional)" />
            </div>
            <div>
              <label className="label">Buttons (one per line, up to 3)</label>
              <textarea name="card0_buttons" value={btns} onChange={(e) => setBtns(e.target.value)} rows={3} className="input"
                placeholder={"Shop on Douyinshop | https://douyinshop.in\nRemind me later | I'll remind you ⏰"} />
            </div>
          </div>
          <CardBlock n={1} card={defaults.cards?.[1]} optional />
          <CardBlock n={2} card={defaults.cards?.[2]} optional />
        </div>

        <div>
          <label className="label">Public comment reply (optional)</label>
          <input name="public_reply_text" defaultValue={defaults.public_reply_text ?? ""} className="input" placeholder="Sent you a DM 💌" />
        </div>

        <div className="flex gap-3">
          <button type="submit" className="btn btn-primary">{submitLabel}</button>
          <Link href="/dashboard/automations" className="btn btn-ghost">Cancel</Link>
        </div>
      </form>

      {/* ---- live Instagram preview ---- */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs">
            <span className="h-6 w-6 rounded-full" style={{ background: "linear-gradient(135deg,#8b7cff,#e879f9)" }} />
            <span className="font-semibold">@{acct?.username ?? acct?.ig_user_id ?? "yourpage"}</span>
            <span className="ml-auto text-dim">DM preview</span>
          </div>

          {scope === "specific" && post?.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.imageUrl} alt="" className="aspect-square w-full object-cover opacity-90" />
          )}

          <div className="space-y-2 p-3">
            <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-accent/15 px-3 py-2 text-xs text-accent">
              {parseKw(defaults)}
            </div>
            <div className="max-w-[88%] overflow-hidden rounded-2xl rounded-tl-sm bg-surface-2 text-sm">
              {image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={image} alt="" className="aspect-video w-full object-cover" />
              )}
              <div className="p-3">
                <div className="whitespace-pre-wrap">{body || "Here you go 💌"}</div>
                {previewBtns.length > 0 && (
                  <div className="mt-2 space-y-1.5">
                    {previewBtns.map((b, i) => (
                      <div key={i} className="rounded-lg border border-border bg-surface px-3 py-1.5 text-center text-xs font-semibold">
                        {b.label} {b.link ? "↗" : ""}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-dim">Updates live as you edit Card 1</p>
      </div>
    </div>
  );
}

function parseKw(d: AutomationDefaults): string {
  const kw = (d.keywords ?? [])[0];
  return kw ? `"${kw}"` : "great post! 😍";
}
