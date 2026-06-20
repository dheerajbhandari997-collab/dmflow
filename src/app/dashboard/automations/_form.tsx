"use client";

import Link from "next/link";
import { useState } from "react";
import type { MediaItem } from "@/lib/media";
import { uploadCardImage } from "./actions";
import { SubmitButton } from "@/app/_components/submit-button";

type Account = { id: string; username: string | null; ig_user_id: string };
type Button = { label: string; url?: string; reply?: string; remind?: boolean };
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
  opening_message?: string | null;
  opening_button?: string | null;
  cards?: CardDefault[];
};

type BtnState = { label: string; kind: "url" | "reply" | "remind"; value: string };
type CardState = { title: string; image_url: string; uploading: boolean; buttons: BtnState[] };

function toCardState(c?: CardDefault): CardState {
  return {
    title: c?.title ?? "",
    image_url: c?.image_url ?? "",
    uploading: false,
    buttons: (c?.buttons ?? []).map((b) => ({
      label: b.label,
      kind: b.url ? "url" : b.reply ? "reply" : "remind",
      value: b.url ?? b.reply ?? "",
    })),
  };
}

const STEP = "rounded-2xl border border-border bg-surface/60 p-5";
const NUM = "flex h-6 w-6 items-center justify-center rounded-full bg-accent/15 text-xs font-bold text-accent";

const fmtCount = (n: number | null) =>
  n == null ? "–" : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `${n}`;
const fmtDate = (ts: string | null) =>
  ts ? new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
const isReel = (t: string) => t === "VIDEO" || t === "REEL" || t === "REELS";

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
  const [name, setName] = useState(defaults.name ?? "");
  const [acctId, setAcctId] = useState(defaults.ig_account_id ?? accounts[0]?.id ?? "");
  const [scope, setScope] = useState(defaults.media_scope ?? "any");
  const [mediaId, setMediaId] = useState(defaults.media_id ?? "");
  const [anyWord, setAnyWord] = useState((defaults.keyword_mode ?? "any") === "any");
  const [keywords, setKeywords] = useState<string[]>(defaults.keywords ?? []);
  const [kwInput, setKwInput] = useState("");
  const [publicReply, setPublicReply] = useState(defaults.public_reply_text ?? "");
  const [openingOn, setOpeningOn] = useState(!!defaults.opening_message);
  const [openingMsg, setOpeningMsg] = useState(defaults.opening_message ?? "");
  const [openingBtn, setOpeningBtn] = useState(defaults.opening_button ?? "Get the link");
  const [cards, setCards] = useState<CardState[]>(
    defaults.cards?.length ? defaults.cards.map(toCardState) : [toCardState()]
  );
  const [showAllMedia, setShowAllMedia] = useState(false);

  const acct = accounts.find((a) => a.id === acctId);
  const post = media.find((m) => m.id === mediaId);

  const setCard = (i: number, patch: Partial<CardState>) =>
    setCards((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const addCard = () => setCards((cs) => (cs.length < 4 ? [...cs, toCardState()] : cs));
  const removeCard = (i: number) => setCards((cs) => cs.filter((_, j) => j !== i));

  const setBtn = (ci: number, bi: number, patch: Partial<BtnState>) =>
    setCard(ci, { buttons: cards[ci].buttons.map((b, j) => (j === bi ? { ...b, ...patch } : b)) });
  const addBtn = (ci: number) =>
    cards[ci].buttons.length < 3 && setCard(ci, { buttons: [...cards[ci].buttons, { label: "", kind: "url", value: "" }] });
  const removeBtn = (ci: number, bi: number) =>
    setCard(ci, { buttons: cards[ci].buttons.filter((_, j) => j !== bi) });

  async function onUpload(ci: number, file: File | undefined) {
    if (!file) return;
    setCard(ci, { uploading: true });
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadCardImage(fd);
    setCard(ci, { uploading: false, ...(res.url ? { image_url: res.url } : {}) });
  }

  const addKeyword = () => {
    const v = kwInput.trim().replace(/,$/, "");
    if (v && !keywords.includes(v) && keywords.length < 20) setKeywords([...keywords, v]);
    setKwInput("");
  };

  // payload for the hidden fields the server action reads
  const cardsPayload = cards.map((c) => ({
    title: c.title,
    image_url: c.image_url || null,
    buttons: c.buttons
      .filter((b) => b.label.trim() && (b.kind === "remind" || b.value.trim()))
      .map((b) =>
        b.kind === "url"
          ? { label: b.label, url: b.value }
          : b.kind === "reply"
          ? { label: b.label, reply: b.value }
          : { label: b.label, remind: true }
      ),
  }));

  return (
    <div className="grid gap-6 md:grid-cols-1 lg:grid-cols-[1fr_340px]">
      <form action={action} className="space-y-4">
        {defaults.id && <input type="hidden" name="id" value={defaults.id} />}
        <input type="hidden" name="ig_account_id" value={acctId} />
        <input type="hidden" name="media_scope" value={scope} />
        <input type="hidden" name="media_id" value={scope === "specific" ? mediaId : ""} />
        <input type="hidden" name="keyword_mode" value={anyWord ? "any" : "contains"} />
        <input type="hidden" name="keywords" value={JSON.stringify(keywords)} />
        <input type="hidden" name="public_reply_text" value={publicReply} />
        <input type="hidden" name="opening_message" value={openingOn ? openingMsg : ""} />
        <input type="hidden" name="opening_button" value={openingOn ? openingBtn : ""} />
        <input type="hidden" name="cards" value={JSON.stringify(cardsPayload)} />

        <div className={STEP}>
          <label className="label">Automation name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} name="name" className="input" placeholder="e.g. Lipstick link" />
          {accounts.length > 1 && (
            <div className="mt-3">
              <label className="label">Instagram account</label>
              <select value={acctId} onChange={(e) => setAcctId(e.target.value)} className="input">
                {accounts.map((a) => <option key={a.id} value={a.id}>@{a.username ?? a.ig_user_id}</option>)}
              </select>
            </div>
          )}
        </div>

        {/* Step 1: trigger post */}
        <div className={STEP}>
          <div className="flex items-center gap-2"><span className={NUM}>1</span><h3 className="font-semibold">When someone comments on</h3></div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[["any", "Any post or reel"], ["specific", "A specific post"]].map(([v, lbl]) => (
              <button type="button" key={v} onClick={() => setScope(v)}
                className={`rounded-xl border p-3 text-left text-sm ${scope === v ? "border-accent bg-accent/10" : "border-border hover:bg-surface-2"}`}>
                {lbl}
              </button>
            ))}
          </div>
          {scope === "specific" && (() => {
            const acctMedia = media.filter((m) => m.accountId === acctId);
            const shown = showAllMedia ? acctMedia : acctMedia.slice(0, 5);
            return (
              <div className="mt-3">
                {acctMedia.length === 0 && <p className="text-xs text-dim">No posts found for this account.</p>}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {shown.map((m) => {
                    const selected = mediaId === m.id;
                    return (
                      <button type="button" key={m.id} onClick={() => setMediaId(m.id)}
                        className={`overflow-hidden rounded-xl border-2 text-left transition-colors ${selected ? "border-accent bg-accent/5" : "border-border hover:border-accent/50"}`}>
                        <div className="relative aspect-square w-full overflow-hidden bg-surface-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {m.imageUrl ? <img src={m.imageUrl} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-[10px] text-dim">{m.mediaType}</span>}
                          <span className="absolute left-1.5 top-1.5 rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-medium text-white">
                            {isReel(m.mediaType) ? "▶ Reel" : m.mediaType === "CAROUSEL_ALBUM" ? "❏ Album" : "▦ Post"}
                          </span>
                          {selected && <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] text-white">✓</span>}
                        </div>
                        <div className="space-y-1 p-2">
                          <div className="flex items-center gap-2 text-[11px] text-dim">
                            <span title="likes">❤ {fmtCount(m.likeCount)}</span>
                            <span title="comments">💬 {fmtCount(m.commentsCount)}</span>
                            <span className="ml-auto">{fmtDate(m.timestamp)}</span>
                          </div>
                          <p className="line-clamp-2 text-[11px] leading-tight text-text/80">{m.caption || <span className="text-dim">No caption</span>}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>
                {!showAllMedia && acctMedia.length > 5 && (
                  <button type="button" onClick={() => setShowAllMedia(true)}
                    className="mt-2 w-full rounded-lg border border-border py-2 text-xs font-medium text-accent hover:bg-surface-2">
                    Show more ({acctMedia.length - 5} more)
                  </button>
                )}
                {showAllMedia && acctMedia.length > 5 && (
                  <button type="button" onClick={() => setShowAllMedia(false)}
                    className="mt-2 w-full rounded-lg border border-border py-2 text-xs font-medium text-dim hover:bg-surface-2">
                    Show less
                  </button>
                )}
              </div>
            );
          })()}
        </div>

        {/* Step 2: keywords */}
        <div className={STEP}>
          <div className="flex items-center gap-2"><span className={NUM}>2</span><h3 className="font-semibold">And the comment contains</h3></div>
          <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={anyWord} onChange={(e) => setAnyWord(e.target.checked)} className="accent-[var(--color-accent)]" />
            Any word (trigger on every comment)
          </label>
          {!anyWord && (
            <div className="mt-3">
              <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-surface-2 p-2">
                {keywords.map((k) => (
                  <span key={k} className="pill bg-accent/15 text-accent">
                    {k}
                    <button type="button" onClick={() => setKeywords(keywords.filter((x) => x !== k))} className="ml-1 opacity-70 hover:opacity-100">×</button>
                  </span>
                ))}
                <input value={kwInput} onChange={(e) => setKwInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addKeyword(); } }}
                  onBlur={addKeyword}
                  placeholder={keywords.length ? "" : "type a keyword, press Enter"}
                  className="min-w-[120px] flex-1 bg-transparent text-sm outline-none" />
              </div>
              <p className="mt-1 text-xs text-dim">{keywords.length}/20 keywords</p>
            </div>
          )}
          <label className="mt-3 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={!!publicReply} onChange={(e) => setPublicReply(e.target.checked ? "Sent you a DM 💌" : "")} className="accent-[var(--color-accent)]" />
            Also reply publicly to the comment
          </label>
          {publicReply && (
            <input value={publicReply} onChange={(e) => setPublicReply(e.target.value)} className="input mt-2" placeholder="Public reply text" />
          )}
        </div>

        {/* Optional: opening DM */}
        <div className={STEP}>
          <label className="flex cursor-pointer items-center gap-2 font-semibold">
            <input type="checkbox" checked={openingOn} onChange={(e) => setOpeningOn(e.target.checked)} className="accent-[var(--color-accent)]" />
            Send an opening message first
          </label>
          <p className="mt-1 text-xs text-dim">A teaser DM with a button — they tap it to get the link/cards. Boosts open rates.</p>
          {openingOn && (
            <div className="mt-3 space-y-2">
              <textarea value={openingMsg} onChange={(e) => setOpeningMsg(e.target.value)} rows={2} className="input" placeholder="Hey! Thanks for commenting 😊 Tap below for the link 👇" />
              <input value={openingBtn} onChange={(e) => setOpeningBtn(e.target.value)} className="input" placeholder="Button text (e.g. Get the link)" maxLength={20} />
            </div>
          )}
        </div>

        {/* Step: cards */}
        <div className={STEP}>
          <div className="flex items-center gap-2"><span className={NUM}>3</span><h3 className="font-semibold">They get a DM with</h3></div>
          <div className="mt-3 space-y-3">
            {cards.map((c, ci) => (
              <div key={ci} className="rounded-xl border border-border bg-surface-2/40 p-3">
                <div className="mb-2 flex items-center justify-between text-xs text-dim">
                  <span>Card {ci + 1}</span>
                  {cards.length > 1 && <button type="button" onClick={() => removeCard(ci)} className="text-danger hover:underline">Remove</button>}
                </div>
                <textarea value={c.title} onChange={(e) => setCard(ci, { title: e.target.value })} rows={2} className="input" placeholder="Message (optional if image/buttons)" />
                {/* image upload */}
                <div className="mt-2">
                  {c.image_url ? (
                    <div className="relative inline-block">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={c.image_url} alt="" className="h-20 w-20 rounded-lg object-cover" />
                      <button type="button" onClick={() => setCard(ci, { image_url: "" })} className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-xs text-white">×</button>
                    </div>
                  ) : (
                    <label className="flex h-20 w-full cursor-pointer items-center justify-center rounded-lg border border-dashed border-border text-xs text-dim hover:bg-surface-2">
                      {c.uploading ? "Uploading…" : "+ Upload image (optional)"}
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(ci, e.target.files?.[0])} />
                    </label>
                  )}
                </div>
                {/* buttons */}
                <div className="mt-2 space-y-2">
                  {c.buttons.map((b, bi) => (
                    <div key={bi} className="space-y-1.5 rounded-xl border border-border bg-surface/40 p-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-medium text-dim">Button {bi + 1}</span>
                        <select value={b.kind} onChange={(e) => setBtn(ci, bi, { kind: e.target.value as "url" | "reply" | "remind" })} className="input ml-auto w-[100px] flex-none">
                          <option value="url">Link</option>
                          <option value="reply">Reply</option>
                          <option value="remind">Remind (12h)</option>
                        </select>
                        <button type="button" onClick={() => removeBtn(ci, bi)} aria-label="Remove button" className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-danger hover:bg-danger/10">×</button>
                      </div>
                      <input value={b.label} onChange={(e) => setBtn(ci, bi, { label: e.target.value })} className="input w-full" placeholder="Button label (e.g. Remind me)" />
                      {b.kind !== "remind" && (
                        <input value={b.value} onChange={(e) => setBtn(ci, bi, { value: e.target.value })} className="input w-full" placeholder={b.kind === "url" ? "https://your-link.com" : "Reply text to send"} />
                      )}
                      {b.kind === "remind" && (
                        <p className="text-xs text-dim">Will send a reminder DM in 12 hours</p>
                      )}
                    </div>
                  ))}
                  {c.buttons.length < 3 && <button type="button" onClick={() => addBtn(ci)} className="text-xs font-medium text-accent hover:underline">+ Add button</button>}
                </div>
              </div>
            ))}
            {cards.length < 4 && <button type="button" onClick={addCard} className="btn btn-ghost w-full">+ Add card</button>}
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <SubmitButton className="btn btn-primary flex-1 sm:flex-none" pendingText="Saving…">{submitLabel}</SubmitButton>
          <Link href="/dashboard/automations" className="btn btn-ghost flex-1 sm:flex-none">Cancel</Link>
        </div>
      </form>

      {/* live preview — responsive */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        <div className="card overflow-hidden">
          <div className="flex items-center gap-2 border-b border-border px-3 py-2 text-xs">
            <span className="h-6 w-6 rounded-full" style={{ background: "linear-gradient(135deg,#8b7cff,#e879f9)" }} />
            <span className="font-semibold">@{acct?.username ?? "yourpage"}</span>
            <span className="ml-auto text-dim">DM preview</span>
          </div>
          {scope === "specific" && post?.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={post.imageUrl} alt="" className="aspect-square w-full object-cover opacity-90" />
          )}
          <div className="space-y-2 p-3">
            <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-accent/15 px-3 py-2 text-xs text-accent">
              {keywords[0] ? `"${keywords[0]}"` : "love this! 😍"}
            </div>
            {cardsPayload.map((c, i) => (
              <div key={i} className="max-w-[88%] overflow-hidden rounded-2xl rounded-tl-sm bg-surface-2 text-sm">
                {c.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image_url} alt="" className="aspect-video w-full object-cover" />
                )}
                <div className="p-3">
                  {c.title && <div className="whitespace-pre-wrap">{c.title}</div>}
                  {c.buttons.length > 0 && (
                    <div className="mt-2 space-y-1.5">
                      {c.buttons.map((b, j) => {
                        const isUrl = "url" in b;
                        const isRemind = "remind" in b;
                        return (
                          <div key={j} className="rounded-lg border border-border bg-surface px-3 py-1.5 text-center text-xs font-semibold">
                            {b.label || "Button"} {isUrl ? "↗" : isRemind ? "⏰" : ""}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-dim">Live preview</p>
      </div>
    </div>
  );
}
