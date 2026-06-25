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
  media_ids?: string[];
  keyword_mode?: string;
  keywords?: string[];
  negative_keywords?: string[];
  public_reply_text?: string | null;
  fallback_reply?: string | null;
  opening_message?: string | null;
  opening_button?: string | null;
  cards?: CardDefault[];
  extraRules?: { keywords: string[]; message: string; buttons: Button[] }[];
};

type BtnState = { label: string; kind: "url" | "reply" | "remind"; value: string };
type CardState = { title: string; image_url: string; uploading: boolean; buttons: BtnState[]; error?: string };

function toCardState(c?: CardDefault): CardState {
  return {
    title: c?.title ?? "",
    image_url: c?.image_url ?? "",
    uploading: false,
    buttons: (c?.buttons ?? []).map((b) => ({
      label: b.label,
      kind: b.url ? "url" : b.reply ? "reply" : b.remind ? "remind" : "url",
      value: b.url ?? b.reply ?? "",
    })) as BtnState[],
  };
}

const CARD = "rounded-2xl border border-border bg-surface/60 p-5";

const fmtCount = (n: number | null) =>
  n == null ? "–" : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `${n}`;
const isReel = (t: string) => t === "VIDEO" || t === "REEL" || t === "REELS";
const splitLines = (s?: string | null) => (s ? s.split("\n").map((x) => x.trim()).filter(Boolean) : []);

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" />
      <span className="thumb" />
    </label>
  );
}

const SUGGESTED_KEYWORDS = ["price", "link", "buy", "info", "details", "order", "shop", "want", "how", "interested"];

const DEFAULT_PUBLIC_REPLIES = ["Sent you a DM 💌", "Check your inbox 📩", "Just replied in your DMs 💬", "DM'd you the details ✨"];
const DEFAULT_FALLBACK_REPLIES = [
  "Couldn't DM you 😅 the link's in our bio — go grab it! 🔗",
  "Our DM didn't go through 💌 check the link in our bio 👆",
  "DMs look closed 😅 tap the link in our bio for the details 🔗",
  "The link's in our bio — grab it there! 🛍️",
];

type DmTemplate = { name: string; emoji: string; message: string; button?: { label: string; kind: "url" } };
const DM_TEMPLATES: DmTemplate[] = [
  { name: "Welcome + Link", emoji: "👋", message: "Hey! Thanks so much for your comment 🙏\nHere's the link you asked for 👇", button: { label: "Get the link", kind: "url" } },
  { name: "Product Link", emoji: "🛍️", message: "Here you go! Tap below to shop this 👇", button: { label: "Shop now", kind: "url" } },
  { name: "Discount Code", emoji: "🎁", message: "Yay! Here's your special offer 🎉\nUse it at checkout 👇", button: { label: "Claim offer", kind: "url" } },
  { name: "Simple Link", emoji: "🔗", message: "Here's the link 👇", button: { label: "Open link", kind: "url" } },
  { name: "Just a reply", emoji: "💬", message: "Thanks for reaching out! 😊 How can I help?" },
];

const STEPS = ["Trigger", "Message", "Go live"] as const;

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
  const [step, setStep] = useState(1);
  const [previewTab, setPreviewTab] = useState<"dm" | "comment">("dm");
  const [name, setName] = useState(defaults.name ?? "");
  const [acctId, setAcctId] = useState(defaults.ig_account_id ?? accounts[0]?.id ?? "");
  const [scope, setScope] = useState(defaults.media_scope ?? "any");
  const MAX_POSTS = 3;
  const [mediaIds, setMediaIds] = useState<string[]>(defaults.media_ids?.length ? defaults.media_ids : defaults.media_id ? [defaults.media_id] : []);
  const toggleMedia = (id: string) =>
    setMediaIds((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : ids.length < MAX_POSTS ? [...ids, id] : ids));
  const [anyWord, setAnyWord] = useState((defaults.keyword_mode ?? "any") === "any");
  const [keywords, setKeywords] = useState<string[]>(defaults.keywords ?? []);
  const [kwInput, setKwInput] = useState("");
  const [negKeywords, setNegKeywords] = useState<string[]>(defaults.negative_keywords ?? []);
  const [negInput, setNegInput] = useState("");
  const [negOn, setNegOn] = useState((defaults.negative_keywords ?? []).length > 0);
  const [publicOn, setPublicOn] = useState(!!defaults.public_reply_text);
  const [publicReplies, setPublicReplies] = useState<string[]>(splitLines(defaults.public_reply_text));
  const [fallbackOn, setFallbackOn] = useState(!!defaults.fallback_reply);
  const [fallbackReplies, setFallbackReplies] = useState<string[]>(splitLines(defaults.fallback_reply));
  const [openingOn, setOpeningOn] = useState(!!defaults.opening_message);
  const [openingMsg, setOpeningMsg] = useState(defaults.opening_message ?? "");
  const [openingBtn, setOpeningBtn] = useState(defaults.opening_button ?? "Get the link");
  const [cards, setCards] = useState<CardState[]>(defaults.cards?.length ? defaults.cards.map(toCardState) : [toCardState()]);
  const [showAllMedia, setShowAllMedia] = useState(false);

  type ExtraRuleState = { keywords: string[]; kwInput: string; message: string; buttons: BtnState[] };
  const [extraRules, setExtraRules] = useState<ExtraRuleState[]>(
    (defaults.extraRules ?? []).map((r) => ({
      keywords: r.keywords ?? [],
      kwInput: "",
      message: r.message ?? "",
      buttons: (r.buttons ?? []).map((b) => ({ label: b.label, kind: (b.url ? "url" : b.reply ? "reply" : "url") as BtnState["kind"], value: b.url ?? b.reply ?? "" })),
    }))
  );
  const setRule = (i: number, patch: Partial<ExtraRuleState>) => setExtraRules((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const addRule = () => setExtraRules((rs) => (rs.length < 8 ? [...rs, { keywords: [], kwInput: "", message: "", buttons: [] }] : rs));
  const removeRule = (i: number) => setExtraRules((rs) => rs.filter((_, j) => j !== i));
  const addRuleKeyword = (i: number) => {
    const r = extraRules[i];
    const v = r.kwInput.trim().replace(/,$/, "");
    if (v && !r.keywords.includes(v) && r.keywords.length < 20) setRule(i, { keywords: [...r.keywords, v], kwInput: "" });
    else setRule(i, { kwInput: "" });
  };
  const setRuleBtn = (i: number, bi: number, patch: Partial<BtnState>) =>
    setRule(i, { buttons: extraRules[i].buttons.map((b, j) => (j === bi ? { ...b, ...patch } : b)) });

  const acct = accounts.find((a) => a.id === acctId);
  const post = media.find((m) => m.id === mediaIds[0]);

  const setCard = (i: number, patch: Partial<CardState>) => setCards((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const addCard = () => setCards((cs) => (cs.length < 4 ? [...cs, toCardState()] : cs));
  const removeCard = (i: number) => setCards((cs) => cs.filter((_, j) => j !== i));
  const setBtn = (ci: number, bi: number, patch: Partial<BtnState>) =>
    setCard(ci, { buttons: cards[ci].buttons.map((b, j) => (j === bi ? { ...b, ...patch } : b)) });
  const addBtn = (ci: number) =>
    cards[ci].buttons.length < 3 && setCard(ci, { buttons: [...cards[ci].buttons, { label: "", kind: "url", value: "" }] });
  const removeBtn = (ci: number, bi: number) => setCard(ci, { buttons: cards[ci].buttons.filter((_, j) => j !== bi) });

  async function onUpload(ci: number, file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setCard(ci, { error: "Please choose an image file." }); return; }
    if (file.size > 5_242_880) { setCard(ci, { error: "That image is too large (max 5MB). Try a smaller one." }); return; }
    setCard(ci, { uploading: true, error: "" });
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await uploadCardImage(fd);
      if (res.url) setCard(ci, { uploading: false, image_url: res.url, error: "" });
      else setCard(ci, { uploading: false, error: res.error || "Upload failed — please try again." });
    } catch {
      setCard(ci, { uploading: false, error: "Upload failed — please try again or use a smaller image." });
    }
  }

  const addKeyword = () => {
    const v = kwInput.trim().replace(/,$/, "");
    if (v && !keywords.includes(v) && keywords.length < 20) setKeywords([...keywords, v]);
    setKwInput("");
  };
  const addNeg = () => {
    const v = negInput.trim().replace(/,$/, "");
    if (v && !negKeywords.includes(v) && negKeywords.length < 20) setNegKeywords([...negKeywords, v]);
    setNegInput("");
  };

  const applyTemplate = (t: DmTemplate) =>
    setCards((cs) => cs.map((c, i) => (i === 0 ? { ...c, title: t.message, buttons: t.button ? [{ label: t.button.label, kind: "url", value: c.buttons[0]?.value ?? "" }] : c.buttons } : c)));

  // A list of rotating-variant inputs (replaces the old "one per line" textarea).
  const renderVariants = (list: string[], set: (v: string[]) => void, placeholder: string) => (
    <div className="mt-3 space-y-2">
      {list.map((v, i) => (
        <div key={i} className="flex items-center gap-2">
          <span className="flex h-6 w-6 flex-none items-center justify-center rounded-full bg-accent/12 text-[11px] font-bold text-accent">{i + 1}</span>
          <input value={v} onChange={(e) => set(list.map((x, j) => (j === i ? e.target.value : x)))} className="input" placeholder={placeholder} />
          <button type="button" onClick={() => set(list.filter((_, j) => j !== i))} aria-label="Remove" className="flex h-9 w-9 flex-none items-center justify-center rounded-lg text-dim hover:bg-danger/10 hover:text-danger">×</button>
        </div>
      ))}
      <button type="button" onClick={() => set([...list, ""])} className="text-xs font-medium text-accent hover:underline">+ Add another version</button>
      <p className="text-xs text-dim">We pick one at random each time, so every commenter gets a different message.</p>
    </div>
  );

  const renderCardEditor = (ci: number, label?: string) => {
    const c = cards[ci];
    return (
      <div className="rounded-xl border border-border bg-surface-2/40 p-3">
        {(label || cards.length > 1) && (
          <div className="mb-2 flex items-center justify-between text-xs text-dim">
            <span>{label ?? `Card ${ci + 1}`}</span>
            {ci > 0 && <button type="button" onClick={() => removeCard(ci)} className="text-danger hover:underline">Remove</button>}
          </div>
        )}
        <textarea value={c.title} onChange={(e) => setCard(ci, { title: e.target.value })} rows={3} className="input" placeholder="Type your message… e.g. Here's the link you asked for 👇" />
        <div className="mt-2">
          {c.uploading ? (
            <div className="flex h-20 w-full items-center justify-center gap-2 rounded-lg border border-dashed border-border text-xs text-dim">
              <span className="spinner" /> Uploading…
            </div>
          ) : c.image_url ? (
            <div className="flex items-center gap-3">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.image_url} alt="" className="h-20 w-20 rounded-lg object-cover" />
                <button type="button" onClick={() => setCard(ci, { image_url: "" })} aria-label="Remove image" className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-xs text-white shadow">×</button>
              </div>
              <label className="cursor-pointer text-xs font-medium text-accent hover:underline">
                Replace image
                <input type="file" accept="image/*" className="hidden" onChange={(e) => { onUpload(ci, e.target.files?.[0]); e.target.value = ""; }} />
              </label>
            </div>
          ) : (
            <label className="flex h-20 w-full cursor-pointer flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed border-border text-center text-dim hover:border-accent/50 hover:bg-surface-2">
              <span className="text-lg">🖼</span>
              <span className="text-xs font-medium">Add an image <span className="opacity-60">(optional)</span></span>
              <span className="text-[10px] opacity-70">JPG or PNG · up to 5MB</span>
              <input type="file" accept="image/*" className="hidden" onChange={(e) => { onUpload(ci, e.target.files?.[0]); e.target.value = ""; }} />
            </label>
          )}
          {c.error && <p className="mt-1 text-xs text-danger">{c.error}</p>}
        </div>
        <div className="mt-2 space-y-2">
          {c.buttons.map((b, bi) => (
            <div key={bi} className="space-y-1.5 rounded-xl border border-border bg-surface/40 p-2">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-medium text-dim">Button {bi + 1}</span>
                <select value={b.kind} onChange={(e) => setBtn(ci, bi, { kind: e.target.value as "url" | "reply" | "remind" })} className="input ml-auto w-[110px] flex-none">
                  <option value="url">🔗 Link</option>
                  <option value="reply">💬 Reply</option>
                  <option value="remind">⏰ Remind</option>
                </select>
                <button type="button" onClick={() => removeBtn(ci, bi)} aria-label="Remove button" className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-danger hover:bg-danger/10">×</button>
              </div>
              <input value={b.label} onChange={(e) => setBtn(ci, bi, { label: e.target.value })} className="input w-full" placeholder={b.kind === "url" ? "Button text (e.g. Shop now)" : b.kind === "reply" ? "Button text (e.g. Tell me more)" : "Button text (e.g. Remind me)"} />
              {b.kind !== "remind" && (
                <input value={b.value} onChange={(e) => setBtn(ci, bi, { value: e.target.value })} className="input w-full" placeholder={b.kind === "url" ? "https://your-link.com" : "Reply text to send"} />
              )}
              {b.kind === "remind" && <p className="text-xs text-dim">Sends a follow-up DM 12 hours later.</p>}
            </div>
          ))}
          {c.buttons.length < 3 && <button type="button" onClick={() => addBtn(ci)} className="text-xs font-medium text-accent hover:underline">+ Add button</button>}
        </div>
      </div>
    );
  };

  const extraRulesPayload = extraRules
    .map((r) => ({
      keywords: r.keywords,
      message: r.message,
      buttons: r.buttons.filter((b) => b.label.trim() && b.value.trim()).map((b) => (b.kind === "url" ? { label: b.label, url: b.value } : { label: b.label, reply: b.value })),
    }))
    .filter((r) => r.keywords.length && (r.message.trim() || r.buttons.length));

  const cardsPayload = cards.map((c) => ({
    title: c.title,
    image_url: c.image_url || null,
    buttons: c.buttons
      .filter((b) => b.label.trim() && (b.kind === "remind" || b.value.trim()))
      .map((b) => (b.kind === "url" ? { label: b.label, url: b.value } : b.kind === "reply" ? { label: b.label, reply: b.value } : { label: b.label, remind: true })),
  }));

  // Per-step gating so users can't advance with an empty step.
  const primaryHasContent = cards.some((c) => c.title.trim() || c.image_url || c.buttons.some((b) => b.label.trim() && (b.kind === "remind" || b.value.trim())));
  const step1Ok = (scope !== "specific" || mediaIds.length > 0) && (anyWord || keywords.length > 0);
  const canNext = step === 1 ? step1Ok : step === 2 ? primaryHasContent : true;
  const next = () => canNext && setStep((s) => Math.min(3, s + 1));

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <form action={action} className="space-y-4">
        {defaults.id && <input type="hidden" name="id" value={defaults.id} />}
        <input type="hidden" name="ig_account_id" value={acctId} />
        <input type="hidden" name="name" value={name} />
        <input type="hidden" name="media_scope" value={scope} />
        <input type="hidden" name="media_id" value={scope === "specific" ? mediaIds[0] ?? "" : ""} />
        <input type="hidden" name="media_ids" value={JSON.stringify(scope === "specific" ? mediaIds : [])} />
        <input type="hidden" name="keyword_mode" value={anyWord ? "any" : "contains"} />
        <input type="hidden" name="keywords" value={JSON.stringify(keywords)} />
        <input type="hidden" name="negative_keywords" value={JSON.stringify(negOn ? negKeywords : [])} />
        <input type="hidden" name="public_reply_text" value={publicOn ? publicReplies.map((s) => s.trim()).filter(Boolean).join("\n") : ""} />
        <input type="hidden" name="fallback_reply" value={fallbackOn ? fallbackReplies.map((s) => s.trim()).filter(Boolean).join("\n") : ""} />
        <input type="hidden" name="opening_message" value={openingOn ? openingMsg : ""} />
        <input type="hidden" name="opening_button" value={openingOn ? openingBtn : ""} />
        <input type="hidden" name="cards" value={JSON.stringify(cardsPayload)} />
        <input type="hidden" name="extra_rules" value={JSON.stringify(extraRulesPayload)} />

        {/* Stepper */}
        <div className="flex flex-wrap items-center gap-1.5">
          {STEPS.map((label, i) => {
            const n = i + 1;
            const active = step === n;
            const done = step > n;
            return (
              <button type="button" key={label} onClick={() => setStep(n)}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${active ? "bg-accent text-white" : done ? "bg-accent/12 text-accent" : "bg-surface-2 text-dim"}`}>
                <span className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${active ? "bg-white/25" : done ? "bg-accent/20" : "bg-surface"}`}>{done ? "✓" : n}</span>
                {label}
              </button>
            );
          })}
        </div>

        {/* ─── Step 1: Trigger ─── */}
        {step === 1 && (
          <div className="space-y-4">
            <div className={CARD}>
              <label className="label">Automation name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="input" placeholder="e.g. Lipstick link" />
              {accounts.length > 1 && (
                <div className="mt-3">
                  <label className="label">Instagram account</label>
                  <select value={acctId} onChange={(e) => setAcctId(e.target.value)} className="input">
                    {accounts.map((a) => <option key={a.id} value={a.id}>@{a.username ?? a.ig_user_id}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div className={CARD}>
              <h3 className="font-semibold">When someone comments on…</h3>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[["any", "Any post or reel"], ["specific", "Specific posts"]].map(([v, lbl]) => (
                  <button type="button" key={v} onClick={() => setScope(v)}
                    className={`rounded-xl border p-3 text-left text-sm ${scope === v ? "border-accent bg-accent/10" : "border-border hover:bg-surface-2"}`}>
                    {lbl}
                  </button>
                ))}
              </div>
              {scope === "specific" && (() => {
                const acctMedia = media.filter((m) => m.accountId === acctId);
                const shown = showAllMedia ? acctMedia : acctMedia.slice(0, 6);
                const full = mediaIds.length >= MAX_POSTS;
                return (
                  <div className="mt-3">
                    <p className="mb-2 text-xs text-dim">Pick up to {MAX_POSTS} posts · <span className="font-semibold text-text">{mediaIds.length} selected</span></p>
                    {acctMedia.length === 0 && <p className="text-xs text-dim">No posts found for this account.</p>}
                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                      {shown.map((m) => {
                        const idx = mediaIds.indexOf(m.id);
                        const selected = idx >= 0;
                        const locked = !selected && full;
                        return (
                          <button type="button" key={m.id} disabled={locked} onClick={() => toggleMedia(m.id)}
                            className={`relative aspect-square overflow-hidden rounded-lg border-2 transition ${selected ? "border-accent" : "border-transparent hover:border-accent/40"} ${locked ? "cursor-not-allowed opacity-40" : ""}`}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {m.imageUrl ? <img src={m.imageUrl} alt="" className="h-full w-full object-cover" /> : <span className="flex h-full w-full items-center justify-center bg-surface-2 text-[9px] text-dim">{m.mediaType}</span>}
                            {(isReel(m.mediaType) || m.mediaType === "CAROUSEL_ALBUM") && (
                              <span className="absolute right-1 top-1 text-sm drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">{isReel(m.mediaType) ? "🎬" : "🖼"}</span>
                            )}
                            <span className="absolute inset-x-0 bottom-0 flex items-center gap-2.5 bg-gradient-to-t from-black/75 via-black/40 to-transparent px-1.5 pb-1 pt-4 text-[10px] font-semibold text-white">
                              <span className="flex items-center gap-0.5">♥ {fmtCount(m.likeCount)}</span>
                              <span className="flex items-center gap-0.5">💬 {fmtCount(m.commentsCount)}</span>
                            </span>
                            {selected && (
                              <span className="absolute inset-0 flex items-center justify-center bg-accent/30">
                                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-sm font-bold text-white">{idx + 1}</span>
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {!showAllMedia && acctMedia.length > 6 && (
                      <button type="button" onClick={() => setShowAllMedia(true)} className="mt-2 w-full rounded-lg border border-border py-2 text-xs font-medium text-accent hover:bg-surface-2">Show all {acctMedia.length} posts</button>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className={CARD}>
              <h3 className="font-semibold">And the comment contains…</h3>
              <div className="mt-3 flex items-center justify-between rounded-xl border border-border bg-surface-2/50 px-3.5 py-2.5">
                <span className="text-sm font-medium">Reply to <b>any</b> comment</span>
                <Toggle checked={anyWord} onChange={setAnyWord} />
              </div>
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
                      placeholder={keywords.length ? "" : "type a word like “price”, press Enter"}
                      className="min-w-[120px] flex-1 bg-transparent text-sm outline-none" />
                  </div>
                  <p className="mt-1 text-xs text-dim">{keywords.length ? `${keywords.length}/20 keywords` : "Add the words people comment to get your reply."}</p>
                  {keywords.length < 20 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-xs text-dim">Suggested:</span>
                      {SUGGESTED_KEYWORDS.filter((s) => !keywords.includes(s)).slice(0, 8).map((s) => (
                        <button type="button" key={s} onClick={() => setKeywords([...keywords, s])} className="rounded-full border border-border px-2.5 py-1 text-xs font-medium text-dim transition-colors hover:border-accent hover:text-accent">+ {s}</button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── Step 2: Message ─── */}
        {step === 2 && (
          <div className="space-y-4">
            <div className={CARD}>
              <h3 className="font-semibold">Send them this DM</h3>
              <div className="mt-3">
                <p className="mb-1.5 text-xs font-medium text-dim">Start from a template</p>
                <div className="flex flex-wrap gap-1.5">
                  {DM_TEMPLATES.map((t) => (
                    <button type="button" key={t.name} onClick={() => applyTemplate(t)} className="rounded-full border border-border bg-surface px-3 py-1.5 text-xs font-medium transition-colors hover:border-accent hover:text-accent">{t.emoji} {t.name}</button>
                  ))}
                </div>
              </div>
              <div className="mt-3">{renderCardEditor(0)}</div>
            </div>

            <div className={CARD}>
              <h3 className="font-semibold">More keyword rules <span className="text-xs font-normal text-dim">(optional)</span></h3>
              <p className="mt-1 text-xs text-dim">Send a <b>different DM</b> for different keywords. The first matching rule wins.</p>
              <div className="mt-3 space-y-3">
                {extraRules.map((r, i) => (
                  <div key={i} className="rounded-xl border border-border bg-surface-2/40 p-3">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-dim">Rule {i + 2}</span>
                      <button type="button" onClick={() => removeRule(i)} className="text-danger hover:underline">Remove</button>
                    </div>
                    <label className="label">When comment contains</label>
                    <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-surface-2 p-2">
                      {r.keywords.map((k) => (
                        <span key={k} className="pill bg-accent/15 text-accent">
                          {k}
                          <button type="button" onClick={() => setRule(i, { keywords: r.keywords.filter((x) => x !== k) })} className="ml-1 opacity-70 hover:opacity-100">×</button>
                        </span>
                      ))}
                      <input value={r.kwInput} onChange={(e) => setRule(i, { kwInput: e.target.value })}
                        onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addRuleKeyword(i); } }}
                        onBlur={() => addRuleKeyword(i)}
                        placeholder={r.keywords.length ? "" : "e.g. size — press Enter"}
                        className="min-w-[110px] flex-1 bg-transparent text-sm outline-none" />
                    </div>
                    <label className="label mt-2.5">Send this DM</label>
                    <textarea value={r.message} onChange={(e) => setRule(i, { message: e.target.value })} rows={2} className="input" placeholder="Type the message for this keyword…" />
                    <div className="mt-2 space-y-2">
                      {r.buttons.map((b, bi) => (
                        <div key={bi} className="space-y-1.5 rounded-xl border border-border bg-surface/40 p-2">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-medium text-dim">Button {bi + 1}</span>
                            <select value={b.kind} onChange={(e) => setRuleBtn(i, bi, { kind: e.target.value as BtnState["kind"] })} className="input ml-auto w-[100px] flex-none">
                              <option value="url">🔗 Link</option>
                              <option value="reply">💬 Reply</option>
                            </select>
                            <button type="button" onClick={() => setRule(i, { buttons: r.buttons.filter((_, j) => j !== bi) })} aria-label="Remove button" className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-danger hover:bg-danger/10">×</button>
                          </div>
                          <input value={b.label} onChange={(e) => setRuleBtn(i, bi, { label: e.target.value })} className="input w-full" placeholder="Button text (e.g. Shop now)" />
                          <input value={b.value} onChange={(e) => setRuleBtn(i, bi, { value: e.target.value })} className="input w-full" placeholder={b.kind === "url" ? "https://your-link.com" : "Reply text to send"} />
                        </div>
                      ))}
                      {r.buttons.length < 2 && <button type="button" onClick={() => setRule(i, { buttons: [...r.buttons, { label: "", kind: "url", value: "" }] })} className="text-xs font-medium text-accent hover:underline">+ Add button</button>}
                    </div>
                  </div>
                ))}
                {extraRules.length < 8 && <button type="button" onClick={addRule} className="btn btn-ghost w-full">+ Add another rule</button>}
              </div>
            </div>
          </div>
        )}

        {/* ─── Step 3: Go live (extras) ─── */}
        {step === 3 && (
          <div className="space-y-4">
            <div className={CARD}>
              <div className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-semibold">Recover blocked DMs <span className="pill bg-success/15 text-success">recommended</span></span>
                <Toggle checked={fallbackOn} onChange={(v) => { setFallbackOn(v); if (v && fallbackReplies.length === 0) setFallbackReplies(DEFAULT_FALLBACK_REPLIES); }} />
              </div>
              <p className="mt-1 text-xs text-dim">~25–30% of commenters can&rsquo;t be DM&rsquo;d. When that happens we publicly reply pointing them to your <b>link in bio</b> so you don&rsquo;t lose the lead.</p>
              {fallbackOn && renderVariants(fallbackReplies, setFallbackReplies, "Couldn't DM you 😅 link's in our bio 🔗")}
            </div>

            <div className={CARD}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">Also reply publicly to the comment</span>
                <Toggle checked={publicOn} onChange={(v) => { setPublicOn(v); if (v && publicReplies.length === 0) setPublicReplies(DEFAULT_PUBLIC_REPLIES); }} />
              </div>
              <p className="mt-1 text-xs text-dim">A public comment reply so others see you responded.</p>
              {publicOn && renderVariants(publicReplies, setPublicReplies, "Sent you a DM 💌")}
            </div>

            <div className={CARD}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">Send a teaser message first</span>
                <Toggle checked={openingOn} onChange={setOpeningOn} />
              </div>
              <p className="mt-1 text-xs text-dim">A short DM with a button — they tap it to get the link. Boosts open rates.</p>
              {openingOn && (
                <div className="mt-3 space-y-2">
                  <textarea value={openingMsg} onChange={(e) => setOpeningMsg(e.target.value)} rows={2} className="input" placeholder="Hey! Thanks for commenting 😊 Tap below for the link 👇" />
                  <input value={openingBtn} onChange={(e) => setOpeningBtn(e.target.value)} className="input" placeholder="Button text (e.g. Get the link)" maxLength={20} />
                </div>
              )}
            </div>

            <div className={CARD}>
              <h3 className="font-semibold">Carousel cards <span className="text-xs font-normal text-dim">(optional)</span></h3>
              <p className="mt-1 text-xs text-dim">Add more swipeable cards to the main DM.</p>
              <div className="mt-3 space-y-3">
                {cards.slice(1).map((_, i) => <div key={i + 1}>{renderCardEditor(i + 1)}</div>)}
                {cards.length < 4 && <button type="button" onClick={addCard} className="btn btn-ghost w-full">+ Add card</button>}
              </div>
            </div>

            <div className={CARD}>
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">Skip comments containing certain words</span>
                <Toggle checked={negOn} onChange={setNegOn} />
              </div>
              {negOn && (
                <div className="mt-2">
                  <div className="flex flex-wrap gap-2 rounded-lg border border-border bg-surface-2 p-2">
                    {negKeywords.map((k) => (
                      <span key={k} className="pill bg-danger/15 text-danger">
                        {k}
                        <button type="button" onClick={() => setNegKeywords(negKeywords.filter((x) => x !== k))} className="ml-1 opacity-70 hover:opacity-100">×</button>
                      </span>
                    ))}
                    <input value={negInput} onChange={(e) => setNegInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addNeg(); } }}
                      onBlur={addNeg}
                      placeholder={negKeywords.length ? "" : "e.g. scam, fake — press Enter"}
                      className="min-w-[120px] flex-1 bg-transparent text-sm outline-none" />
                  </div>
                  <p className="mt-1 text-xs text-dim">Skips spammy or off-topic comments.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Nav */}
        <div className="flex items-center justify-between gap-3 pt-1">
          {step > 1 ? (
            <button type="button" onClick={() => setStep((s) => s - 1)} className="btn btn-ghost">← Back</button>
          ) : (
            <Link href="/dashboard/automations" className="btn btn-ghost">Cancel</Link>
          )}
          {step < 3 ? (
            <button type="button" onClick={next} disabled={!canNext} className="btn btn-primary disabled:opacity-50">Next →</button>
          ) : (
            <SubmitButton className="btn btn-primary" pendingText="Saving…">{submitLabel}</SubmitButton>
          )}
        </div>
        {!canNext && step < 3 && (
          <p className="text-right text-xs text-dim">{step === 1 ? "Pick a post and at least one keyword to continue." : "Add a message, image, or button to continue."}</p>
        )}
      </form>

      {/* Live preview — accurate Instagram phone mockup */}
      <div className="lg:sticky lg:top-6 lg:self-start">
        {(() => {
          const username = acct?.username ?? "yourpage";
          const previewCards = cards.filter((c) => c.title.trim() || c.image_url || c.buttons.some((b) => b.label.trim()));
          const commenterText = anyWord ? "Love this! 😍" : `${keywords[0] ?? "your keyword"} 😍`;
          const publicReplyText = (publicOn && publicReplies.map((s) => s.trim()).find(Boolean)) || null;
          const Avatar = ({ from, size = 28 }: { from: string; size?: number }) => (
            <span className={`flex-none rounded-full bg-gradient-to-br ${from}`} style={{ height: size, width: size }} />
          );
          // One DM card (image + text + IG-blue buttons). `carousel` makes it a fixed-width swipe item.
          const dmCard = (c: CardState, carousel = false) => {
            const btns = c.buttons.filter((b) => b.label.trim());
            return (
              <div className={`overflow-hidden rounded-2xl bg-slate-100 ${carousel ? "w-[150px] flex-none" : "rounded-bl-md"}`}>
                {c.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.image_url} alt="" className="aspect-[1.4] w-full object-cover" />
                )}
                {c.title.trim() && <p className="whitespace-pre-wrap px-3 py-2 text-xs leading-snug text-slate-900">{c.title}</p>}
                {btns.length > 0 && (
                  <div className="bg-white">
                    {btns.map((b, j) => (
                      <p key={j} className="border-t border-slate-200 px-3 py-2 text-center text-xs font-semibold text-[#0095f6]">{b.label}</p>
                    ))}
                  </div>
                )}
              </div>
            );
          };
          return (
            <div className="mx-auto w-[300px] max-w-full">
              {/* tabs */}
              <div className="mb-3 flex gap-1 rounded-full bg-surface-2 p-1">
                {(["dm", "comment"] as const).map((t) => (
                  <button type="button" key={t} onClick={() => setPreviewTab(t)}
                    className={`flex-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${previewTab === t ? "bg-surface text-accent shadow-sm" : "text-dim"}`}>
                    {t === "dm" ? "📩 The DM" : "💬 The comment"}
                  </button>
                ))}
              </div>

              {/* phone */}
              <div className="overflow-hidden rounded-[2rem] border-[7px] border-slate-900 bg-white shadow-[var(--shadow-lg)]">
                {/* status bar */}
                <div className="flex items-center justify-between bg-white px-5 pb-1 pt-2 text-[10px] font-bold text-slate-900">
                  <span>9:41</span>
                  <span className="flex items-center gap-1 text-[8px]">▮▮▮ 5G ▰▰</span>
                </div>

                {previewTab === "dm" ? (
                  <div className="bg-white">
                    {/* DM header */}
                    <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
                      <span className="text-lg leading-none text-slate-900">‹</span>
                      <Avatar from="from-indigo-400 to-fuchsia-400" />
                      <div className="leading-tight">
                        <p className="text-xs font-semibold text-slate-900">{username}</p>
                        <p className="text-[9px] text-slate-400">Instagram</p>
                      </div>
                      <span className="ml-auto text-sm text-slate-900">⌕ ⓘ</span>
                    </div>
                    {/* thread */}
                    <div className="min-h-[260px] space-y-2.5 px-3 py-3">
                      {openingOn && openingMsg.trim() && (
                        <div className="flex items-end gap-1.5">
                          <Avatar from="from-indigo-400 to-fuchsia-400" size={22} />
                          <div className="max-w-[78%] overflow-hidden rounded-2xl rounded-bl-md bg-slate-100">
                            <p className="whitespace-pre-wrap px-3 py-2 text-xs text-slate-900">{openingMsg}</p>
                            {openingBtn.trim() && <p className="border-t border-slate-200 px-3 py-2 text-center text-xs font-semibold text-[#0095f6]">{openingBtn}</p>}
                          </div>
                        </div>
                      )}
                      {previewCards.length === 0 && !openingOn && (
                        <p className="pt-12 text-center text-[11px] text-slate-300">Your DM will appear here</p>
                      )}
                      {previewCards.length > 0 && (
                        <div className="flex items-end gap-1.5">
                          <Avatar from="from-indigo-400 to-fuchsia-400" size={22} />
                          {previewCards.length === 1 ? (
                            <div className="max-w-[80%]">{dmCard(previewCards[0])}</div>
                          ) : (
                            // Multiple cards = ONE message rendered as a horizontal swipe carousel (like Instagram).
                            <div className="flex max-w-[84%] gap-2 overflow-x-auto pb-1">
                              {previewCards.map((c, i) => <div key={i}>{dmCard(c, true)}</div>)}
                            </div>
                          )}
                        </div>
                      )}
                      {previewCards.length > 1 && <p className="pl-9 text-[9px] text-slate-400">↔ one message · swipe through {previewCards.length} cards</p>}
                      {previewCards.length > 0 && <p className="pr-1 text-right text-[9px] text-slate-300">Delivered · just now</p>}
                    </div>
                    {/* composer */}
                    <div className="flex items-center gap-2 border-t border-slate-100 px-3 py-2">
                      <div className="flex-1 rounded-full bg-slate-100 px-3 py-1.5 text-[11px] text-slate-400">Message…</div>
                      <span className="text-[11px] font-semibold text-[#0095f6]">Send</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-white">
                    {/* post header */}
                    <div className="flex items-center gap-2 px-3 py-2">
                      <Avatar from="from-indigo-400 to-fuchsia-400" size={26} />
                      <span className="text-xs font-semibold text-slate-900">{username}</span>
                      <span className="ml-auto text-slate-400">···</span>
                    </div>
                    {/* post image */}
                    <div className="relative aspect-square w-full overflow-hidden bg-gradient-to-br from-indigo-100 via-fuchsia-100 to-rose-100">
                      {scope === "specific" && post?.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={post.imageUrl} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <span className="absolute inset-0 flex items-center justify-center text-4xl">📸</span>
                      )}
                    </div>
                    {/* actions */}
                    <div className="flex items-center gap-4 px-3 pt-2 text-slate-900">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-6 w-6"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 1 0-7.8 7.8l1 1.1L12 21l7.8-7.5 1-1.1a5.5 5.5 0 0 0 0-7.8z" /></svg>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-6 w-6"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.4 8.4 0 0 1-3.9-.9L3 20l1.1-5A8.4 8.4 0 1 1 21 11.5z" /></svg>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="h-6 w-6"><path d="m22 2-7 20-4-9-9-4z" /></svg>
                    </div>
                    {/* comments */}
                    <div className="space-y-3 px-3 py-2.5">
                      <p className="text-[11px] font-semibold text-slate-900">{fmtCount(post?.likeCount ?? 248)} likes</p>
                      <div className="flex items-start gap-2">
                        <Avatar from="from-rose-300 to-orange-300" size={26} />
                        <div className="flex-1">
                          <p className="text-xs text-slate-900"><span className="font-semibold">mia.styles</span> {commenterText}</p>
                          <p className="mt-0.5 text-[9px] text-slate-400">2h · Reply</p>
                          {publicReplyText && (
                            <div className="mt-2 flex items-start gap-2">
                              <Avatar from="from-indigo-400 to-fuchsia-400" size={22} />
                              <div>
                                <p className="text-xs text-slate-900"><span className="font-semibold">{username}</span> {publicReplyText}</p>
                                <p className="mt-0.5 text-[9px] text-slate-400">1h · Reply</p>
                              </div>
                            </div>
                          )}
                        </div>
                        <span className="text-xs text-slate-300">♡</span>
                      </div>
                      {!publicReplyText && <p className="text-[10px] text-slate-300">Turn on “reply publicly” in Step 3 to show your reply here.</p>}
                    </div>
                  </div>
                )}
              </div>
              <p className="mt-2 text-center text-xs text-dim">Live preview · what they&rsquo;ll see</p>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
