import crypto from "node:crypto";

// Instagram API with Instagram Login (graph.instagram.com) — no Facebook Page required.
const GRAPH = "https://graph.instagram.com";
const VERSION = "v24.0";
const APP_ID = process.env.INSTAGRAM_APP_ID ?? "";
const APP_SECRET = process.env.INSTAGRAM_APP_SECRET ?? "";
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
const REDIRECT = `${APP_URL}/api/instagram/callback`;

const SCOPES = [
  "instagram_business_basic",
  "instagram_business_manage_comments",
  "instagram_business_manage_messages",
];

export function getAuthUrl(state: string): string {
  const p = new URLSearchParams({
    client_id: APP_ID,
    redirect_uri: REDIRECT,
    scope: SCOPES.join(","),
    response_type: "code",
    state,
  });
  return `https://www.instagram.com/oauth/authorize?${p.toString()}`;
}

export async function exchangeCodeForToken(code: string) {
  const body = new URLSearchParams({
    client_id: APP_ID,
    client_secret: APP_SECRET,
    grant_type: "authorization_code",
    redirect_uri: REDIRECT,
    code,
  });
  const res = await fetch("https://api.instagram.com/oauth/access_token", { method: "POST", body });
  if (!res.ok) throw new Error(`IG code exchange ${res.status}: ${await res.text()}`);
  return (await res.json()) as { access_token: string; user_id: string; permissions?: string };
}

export async function getLongLivedToken(shortToken: string) {
  const p = new URLSearchParams({
    grant_type: "ig_exchange_token",
    client_secret: APP_SECRET,
    access_token: shortToken,
  });
  const res = await fetch(`${GRAPH}/access_token?${p.toString()}`);
  if (!res.ok) throw new Error(`IG long-lived token ${res.status}: ${await res.text()}`);
  return (await res.json()) as { access_token: string; token_type: string; expires_in: number };
}

export async function refreshLongLivedToken(token: string) {
  const p = new URLSearchParams({ grant_type: "ig_refresh_token", access_token: token });
  const res = await fetch(`${GRAPH}/refresh_access_token?${p.toString()}`);
  if (!res.ok) throw new Error(`IG refresh ${res.status}: ${await res.text()}`);
  return (await res.json()) as { access_token: string; expires_in: number };
}

export async function getProfile(token: string) {
  const p = new URLSearchParams({ fields: "user_id,username", access_token: token });
  const res = await fetch(`${GRAPH}/${VERSION}/me?${p.toString()}`);
  if (!res.ok) throw new Error(`IG profile ${res.status}: ${await res.text()}`);
  return (await res.json()) as { user_id: string; username: string };
}

// Resolve a message sender's IG username from their IGSID (within the 24h messaging window).
export async function getSenderUsername(senderId: string, token: string): Promise<string | null> {
  const p = new URLSearchParams({ fields: "username", access_token: token });
  const res = await fetch(`${GRAPH}/${VERSION}/${senderId}?${p.toString()}`);
  if (!res.ok) return null;
  const j = (await res.json()) as { username?: string };
  return j.username ?? null;
}

// Subscribe the app to this IG account's webhook events (comments + messages for postbacks).
export async function subscribeComments(igId: string, token: string) {
  const p = new URLSearchParams({ subscribed_fields: "comments,messages", access_token: token });
  const res = await fetch(`${GRAPH}/${VERSION}/${igId}/subscribed_apps?${p.toString()}`, { method: "POST" });
  if (!res.ok) throw new Error(`IG subscribe ${res.status}: ${await res.text()}`);
  return res.json();
}

// A button is either a link (url), a quick-reply (reply text sent on tap), or a remind button.
type LinkButton = { label: string; url?: string; reply?: string; payload?: string; remind?: boolean };

export type Card = { title?: string; image_url?: string | null; buttons?: LinkButton[] };

// A button → web_url (link), raw postback (custom payload), or quick reply (`reply:` text).
function mapButton(b: LinkButton) {
  if (b.payload) return { type: "postback", title: b.label.slice(0, 20), payload: b.payload };
  if (b.url) return { type: "web_url", url: b.url, title: b.label.slice(0, 20) };
  return { type: "postback", title: b.label.slice(0, 20), payload: `reply:${b.reply ?? ""}` };
}

function cardToElement(c: Card) {
  const full = c.title ?? "";
  const buttons = (c.buttons ?? []).slice(0, 3).map(mapButton);
  return {
    title: full.slice(0, 80) || " ", // generic template requires a title
    ...(full.length > 80 ? { subtitle: full.slice(80, 160) } : {}),
    ...(c.image_url ? { image_url: c.image_url } : {}),
    ...(buttons.length ? { buttons } : {}),
  };
}

// Private Reply to a comment (one per comment, within 7 days). A single text-only
// card sends as plain text; anything richer sends a generic-template carousel
// (image + link/quick-reply buttons, up to 10 cards).
function buildMessage(cards: Card[]) {
  const usable = cards.filter((c) => (c.title && c.title.trim()) || c.image_url || (c.buttons ?? []).length);
  const onlyText = usable.length === 1 && !usable[0].image_url && !(usable[0].buttons ?? []).length;
  return onlyText
    ? { text: (usable[0].title ?? "").slice(0, 1000) }
    : {
        attachment: {
          type: "template",
          payload: { template_type: "generic", elements: usable.slice(0, 10).map(cardToElement) },
        },
      };
}

export async function sendPrivateReply(igId: string, token: string, commentId: string, cards: Card[]) {
  return igSend(igId, token, { recipient: { comment_id: commentId }, message: buildMessage(cards) });
}

// Send cards to a user id (within the 24h window — e.g. after they tap an opening-DM button).
export async function sendCardsToUser(igId: string, token: string, userId: string, cards: Card[]) {
  return igSend(igId, token, { recipient: { id: userId }, message: buildMessage(cards) });
}

// Normal DM to a user id (within the 24h window — e.g. after a postback tap).
export async function sendMessage(igId: string, token: string, recipientId: string, text: string) {
  return igSend(igId, token, { recipient: { id: recipientId }, message: { text: text.slice(0, 1000) } });
}

async function igSend(igId: string, token: string, payload: unknown) {
  const res = await fetch(`${GRAPH}/${VERSION}/${igId}/messages?access_token=${encodeURIComponent(token)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`IG send ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

// Public comment reply ("Sent you a DM 💌"), optional.
export async function replyToComment(commentId: string, token: string, message: string) {
  const p = new URLSearchParams({ message, access_token: token });
  const res = await fetch(`${GRAPH}/${VERSION}/${commentId}/replies?${p.toString()}`, { method: "POST" });
  if (!res.ok) throw new Error(`IG comment reply ${res.status}: ${await res.text()}`);
  return res.json();
}

export type IGComment = {
  id: string;
  text?: string;
  username?: string;
  timestamp?: string;
  from?: { id?: string; username?: string };
};

// Existing comments on a media (for "run on existing comments").
// Paginates through ALL pages (IG returns ~25/page by default) up to a safety cap.
export async function getMediaComments(mediaId: string, token: string): Promise<IGComment[]> {
  const out: IGComment[] = [];
  const p = new URLSearchParams({ fields: "id,text,username,timestamp,from", limit: "100", access_token: token });
  let url: string | null = `${GRAPH}/${VERSION}/${mediaId}/comments?${p.toString()}`;
  let pages = 0;
  while (url && pages < 50) { // cap ~5000 comments to avoid runaway loops
    const res: Response = await fetch(url);
    if (!res.ok) break;
    const json = await res.json();
    for (const c of (json.data ?? []) as IGComment[]) out.push(c);
    url = json.paging?.next ?? null; // full URL incl. token + cursor
    pages++;
  }
  return out;
}

// Recent media ids for the connected account.
export async function getRecentMediaIds(token: string, limit = 10): Promise<string[]> {
  const p = new URLSearchParams({ fields: "id", limit: String(limit), access_token: token });
  const res = await fetch(`${GRAPH}/${VERSION}/me/media?${p.toString()}`);
  if (!res.ok) return [];
  const json = await res.json();
  return ((json.data ?? []) as { id: string }[]).map((m) => m.id);
}

// Verify Meta webhook payload signature (X-Hub-Signature-256: sha256=<hmac>).
export function verifySignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!signatureHeader || !APP_SECRET) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", APP_SECRET).update(rawBody).digest("hex");
  const a = Buffer.from(signatureHeader);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
