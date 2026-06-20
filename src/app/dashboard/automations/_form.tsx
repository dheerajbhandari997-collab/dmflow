import Link from "next/link";
import type { MediaItem } from "@/lib/media";

const field = "w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm outline-none focus:border-indigo-500";
const label = "block text-sm font-medium text-neutral-700";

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

function CardBlock({ n, card, optional }: { n: number; card?: CardDefault; optional?: boolean }) {
  return (
    <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-4 space-y-3">
      <div className="text-sm font-semibold text-neutral-800">Card {n + 1}{optional ? " (optional)" : ""}</div>
      <div>
        <label className={label}>Message / title</label>
        <textarea name={`card${n}_body`} defaultValue={card?.title ?? ""} rows={2} className={field}
          placeholder="Leave blank for image + buttons only" />
      </div>
      <div>
        <label className={label}>Card image URL</label>
        <input name={`card${n}_image`} defaultValue={card?.image_url ?? ""} className={field}
          placeholder="https://…/product.jpg (optional)" />
      </div>
      <div>
        <label className={label}>Buttons (one per line, up to 3)</label>
        <textarea name={`card${n}_buttons`} defaultValue={buttonsToText(card?.buttons)} rows={3} className={field}
          placeholder={"Shop on Douyinshop | https://douyinshop.in\nRemind me later | I'll remind you in 24h ⏰"} />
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
  const keywordsText = (defaults.keywords ?? []).join(", ");
  const cards = defaults.cards ?? [];

  return (
    <form action={action} className="mt-6 space-y-5">
      {defaults.id && <input type="hidden" name="id" value={defaults.id} />}

      <div>
        <label className={label}>Name</label>
        <input name="name" defaultValue={defaults.name} className={field} placeholder="e.g. Lipstick link" />
      </div>

      <div>
        <label className={label}>Instagram account</label>
        <select name="ig_account_id" defaultValue={defaults.ig_account_id} className={field}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>@{a.username ?? a.ig_user_id}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label}>Applies to</label>
          <select name="media_scope" defaultValue={defaults.media_scope ?? "any"} className={field}>
            <option value="any">Any post / reel</option>
            <option value="specific">A specific post</option>
          </select>
        </div>
        <div>
          <label className={label}>Post (if specific)</label>
          <select name="media_id" defaultValue={defaults.media_id ?? ""} className={field}>
            <option value="">— pick a post —</option>
            {media.map((m) => (
              <option key={m.id} value={m.id}>{m.mediaType} · {m.caption || m.permalink}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={label}>Trigger when comment</label>
          <select name="keyword_mode" defaultValue={defaults.keyword_mode ?? "any"} className={field}>
            <option value="any">is anything</option>
            <option value="contains">contains keyword</option>
            <option value="exact">exactly matches</option>
          </select>
        </div>
        <div>
          <label className={label}>Keywords (comma-separated)</label>
          <input name="keywords" defaultValue={keywordsText} className={field} placeholder="link, price, want" />
        </div>
      </div>

      <div className="space-y-3">
        <p className="text-sm font-medium text-neutral-700">DM cards (carousel)</p>
        <p className="text-xs text-neutral-500">
          Each card can have an image + up to 3 buttons. Buttons: <code>Label | https://link</code> opens a
          link; <code>Label | text</code> sends that text back when tapped (e.g. &quot;Remind me later&quot;).
        </p>
        <CardBlock n={0} card={cards[0]} />
        <CardBlock n={1} card={cards[1]} optional />
        <CardBlock n={2} card={cards[2]} optional />
      </div>

      <div>
        <label className={label}>Public comment reply (optional)</label>
        <input name="public_reply_text" defaultValue={defaults.public_reply_text ?? ""} className={field} placeholder="Sent you a DM 💌" />
      </div>

      <div className="flex gap-3">
        <button type="submit" className="rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          {submitLabel}
        </button>
        <Link href="/dashboard/automations" className="rounded-lg border border-neutral-300 px-5 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50">
          Cancel
        </Link>
      </div>
    </form>
  );
}
