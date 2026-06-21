"use client";

import { useState } from "react";
import { uploadCardImage } from "@/app/dashboard/automations/actions";

export type Btn = { label: string; kind: "url" | "reply" | "remind"; value: string };
export type Card = { title: string; image_url: string; buttons: Btn[] };

export type CardPayload = { title: string; image_url: string | null; buttons: ({ label: string; url: string } | { label: string; reply: string } | { label: string; remind: true })[] };

export function toPayload(cards: Card[]): CardPayload[] {
  return cards.map((c) => ({
    title: c.title,
    image_url: c.image_url || null,
    buttons: c.buttons
      .filter((b) => b.label.trim() && (b.kind === "remind" || b.value.trim()))
      .map((b) => (b.kind === "url" ? { label: b.label, url: b.value } : b.kind === "reply" ? { label: b.label, reply: b.value } : { label: b.label, remind: true as const })),
  }));
}

export function fromPayload(payload: CardPayload[] | undefined): Card[] {
  if (!payload?.length) return [{ title: "", image_url: "", buttons: [] }];
  return payload.map((c) => ({
    title: c.title ?? "",
    image_url: c.image_url ?? "",
    buttons: (c.buttons ?? []).map((b) => ("url" in b ? { label: b.label, kind: "url" as const, value: b.url } : "reply" in b ? { label: b.label, kind: "reply" as const, value: b.reply } : { label: b.label, kind: "remind" as const, value: "" })),
  }));
}

export function CardsEditor({ cards, onChange }: { cards: Card[]; onChange: (c: Card[]) => void }) {
  const [uploading, setUploading] = useState<number | null>(null);
  const setCard = (i: number, patch: Partial<Card>) => onChange(cards.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const addCard = () => cards.length < 4 && onChange([...cards, { title: "", image_url: "", buttons: [] }]);
  const removeCard = (i: number) => onChange(cards.filter((_, j) => j !== i));
  const setBtn = (ci: number, bi: number, patch: Partial<Btn>) => setCard(ci, { buttons: cards[ci].buttons.map((b, j) => (j === bi ? { ...b, ...patch } : b)) });
  const addBtn = (ci: number) => cards[ci].buttons.length < 3 && setCard(ci, { buttons: [...cards[ci].buttons, { label: "", kind: "url", value: "" }] });
  const removeBtn = (ci: number, bi: number) => setCard(ci, { buttons: cards[ci].buttons.filter((_, j) => j !== bi) });

  async function onUpload(ci: number, file: File | undefined) {
    if (!file) return;
    setUploading(ci);
    const fd = new FormData();
    fd.append("file", file);
    const res = await uploadCardImage(fd);
    setUploading(null);
    if (res.url) setCard(ci, { image_url: res.url });
  }

  return (
    <div className="space-y-3">
      {cards.map((c, ci) => (
        <div key={ci} className="rounded-xl border border-border bg-surface-2/40 p-3">
          <div className="mb-2 flex items-center justify-between text-xs text-dim">
            <span>Card {ci + 1}</span>
            {cards.length > 1 && <button type="button" onClick={() => removeCard(ci)} className="text-danger hover:underline">Remove</button>}
          </div>
          <textarea value={c.title} onChange={(e) => setCard(ci, { title: e.target.value })} rows={2} className="input" placeholder="Message text" />
          <div className="mt-2">
            {c.image_url ? (
              <div className="relative inline-block">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={c.image_url} alt="" className="h-20 w-20 rounded-lg object-cover" />
                <button type="button" onClick={() => setCard(ci, { image_url: "" })} className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-xs text-white">×</button>
              </div>
            ) : (
              <label className="flex h-16 w-full cursor-pointer items-center justify-center rounded-lg border border-dashed border-border text-xs text-dim hover:bg-surface-2">
                {uploading === ci ? "Uploading…" : "+ Image (optional)"}
                <input type="file" accept="image/*" className="hidden" onChange={(e) => onUpload(ci, e.target.files?.[0])} />
              </label>
            )}
          </div>
          <div className="mt-2 space-y-2">
            {c.buttons.map((b, bi) => (
              <div key={bi} className="space-y-1.5 rounded-xl border border-border bg-surface/40 p-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-medium text-dim">Button {bi + 1}</span>
                  <select value={b.kind} onChange={(e) => setBtn(ci, bi, { kind: e.target.value as Btn["kind"] })} className="input ml-auto w-[104px] flex-none">
                    <option value="url">Link</option>
                    <option value="reply">Reply</option>
                    <option value="remind">Remind 12h</option>
                  </select>
                  <button type="button" onClick={() => removeBtn(ci, bi)} className="flex h-8 w-8 flex-none items-center justify-center rounded-lg text-danger hover:bg-danger/10">×</button>
                </div>
                <input value={b.label} onChange={(e) => setBtn(ci, bi, { label: e.target.value })} className="input w-full" placeholder="Button label (e.g. Shop now)" />
                {b.kind !== "remind" && <input value={b.value} onChange={(e) => setBtn(ci, bi, { value: e.target.value })} className="input w-full" placeholder={b.kind === "url" ? "https://your-link.com" : "Reply text to send"} />}
              </div>
            ))}
            {c.buttons.length < 3 && <button type="button" onClick={() => addBtn(ci)} className="text-xs font-medium text-accent hover:underline">+ Add button</button>}
          </div>
        </div>
      ))}
      {cards.length < 4 && <button type="button" onClick={addCard} className="btn btn-ghost w-full text-xs">+ Add card</button>}
    </div>
  );
}
