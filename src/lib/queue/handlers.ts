import { createAdminClient } from "../supabase/admin";
import { decrypt, encrypt } from "../crypto";
import {
  sendPrivateReply,
  sendCardsToUser,
  sendMessage,
  replyToComment,
  refreshLongLivedToken,
  getSenderUsername,
  type Card,
} from "../instagram";
import { commentMatches, type KeywordMode, type MediaScope } from "../matcher";
import { generateDmReply } from "../ai";
import { buildCatalogText } from "../catalog";
import { wrapTrackedLinks } from "../links";
import { reminderQueue, REMINDER_DELAY_MS, type CommentJob, type PostbackJob, type ReminderJob, type AiDmJob } from "./queues";

const HOURLY_LIMIT = 200; // Meta cap: 200 messages/hour/account

type Trigger = { media_scope: MediaScope; media_id: string | null; media_ids?: string[] | null; keyword_mode: KeywordMode; keywords: string[]; negative_keywords?: string[] | null; sort?: number | null };
type Template = {
  body: string;
  buttons: { label: string; url?: string; reply?: string; remind?: boolean }[];
  public_reply_text: string | null;
  fallback_reply?: string | null;
  image_url?: string | null;
  cards?: Card[] | null;
  opening_message?: string | null;
  opening_button?: string | null;
  sort?: number | null;
};

// Public replies can hold several variants (one per line); pick one at random so
// Instagram doesn't flag repeated identical comment replies as spam.
function pickVariant(text: string | null | undefined): string | null {
  const lines = (text ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
  return lines.length ? lines[Math.floor(Math.random() * lines.length)] : null;
}
type Automation = { id: string; org_id: string; triggers: Trigger[]; dm_templates: Template[] };
type SupabaseError = { code?: string; message?: string } | null;

function missingOptionalTemplateColumn(error: SupabaseError) {
  return error?.code === "42703";
}

// Insert a message_log row; degrade gracefully if dedupe columns aren't migrated yet.
async function logMessage(admin: ReturnType<typeof createAdminClient>, row: Record<string, unknown>) {
  const res = await admin.from("message_log").insert(row);
  if ((res.error as SupabaseError)?.code === "42703") {
    const base = { ...row };
    delete base.commenter_id;
    delete base.media_id;
    await admin.from("message_log").insert(base);
  }
}

async function loadActiveAutomations(admin: ReturnType<typeof createAdminClient>, accountId: string) {
  const withCards = await admin
    .from("automations")
    .select("id, org_id, triggers(media_scope, media_id, media_ids, keyword_mode, keywords, negative_keywords, sort), dm_templates(body, buttons, public_reply_text, fallback_reply, image_url, cards, opening_message, opening_button, sort)")
    .eq("ig_account_id", accountId)
    .eq("status", "active");
  let data: unknown = withCards.data;
  let error: SupabaseError = withCards.error;

  if (missingOptionalTemplateColumn(error)) {
    const withoutCards = await admin
      .from("automations")
      .select("id, org_id, triggers(media_scope, media_id, keyword_mode, keywords), dm_templates(body, buttons, public_reply_text, image_url)")
      .eq("ig_account_id", accountId)
      .eq("status", "active");
    data = withoutCards.data;
    error = withoutCards.error;
  }

  if (missingOptionalTemplateColumn(error)) {
    const base = await admin
      .from("automations")
      .select("id, org_id, triggers(media_scope, media_id, keyword_mode, keywords), dm_templates(body, buttons, public_reply_text)")
      .eq("ig_account_id", accountId)
      .eq("status", "active");
    data = base.data;
    error = base.error;
  }

  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Automation[];
}

// Comment → DM pipeline. Idempotent (one DM per comment), rate-limited, opt-out aware.
export async function handleComment(data: CommentJob, ctx?: { lastAttempt?: boolean }) {
  const { igUserId, commentId, text, fromId, fromUsername, mediaId } = data;
  const admin = createAdminClient();

  // Resolve the connected account.
  const { data: account } = await admin
    .from("instagram_accounts")
    .select("id, org_id, access_token_enc")
    .eq("ig_user_id", igUserId)
    .maybeSingle();
  if (!account) return { skipped: "no_account" };

  // Don't reply to the brand's own comments.
  if (fromId === igUserId) return { skipped: "self_comment" };

  // Dedupe — one DM per comment.
  const { data: existing } = await admin.from("message_log").select("id").eq("comment_id", commentId).maybeSingle();
  if (existing) return { skipped: "duplicate" };

  // Per-user-per-post: don't DM the same person twice for the same post.
  const prior = await admin
    .from("message_log")
    .select("id")
    .eq("commenter_id", fromId)
    .eq("media_id", mediaId)
    .eq("status", "sent")
    .maybeSingle();
  if (!prior.error && prior.data) return { skipped: "already_sent_for_post" };

  // Active automations for this account. Each automation can hold several rules
  // (a trigger paired with its DM template by `sort`); the first keyword match wins.
  const autos = await loadActiveAutomations(admin, account.id);
  let match: Automation | null = null;
  let template: Template | null = null;
  for (const a of autos) {
    const trigs = [...(a.triggers ?? [])].sort((x, y) => (x.sort ?? 0) - (y.sort ?? 0));
    const tmplBySort = new Map((a.dm_templates ?? []).map((t) => [t.sort ?? 0, t]));
    for (const trig of trigs) {
      if (commentMatches(trig, { text, mediaId })) {
        match = a;
        template = tmplBySort.get(trig.sort ?? 0) ?? a.dm_templates?.[0] ?? null;
        break;
      }
    }
    if (match) break;
  }
  if (!match) return { skipped: "no_match" };

  // Opt-out check.
  const { data: contact } = await admin
    .from("contacts")
    .select("opted_out")
    .eq("ig_account_id", account.id)
    .eq("commenter_id", fromId)
    .maybeSingle();
  if (contact?.opted_out) {
    await logMessage(admin, { org_id: match.org_id, automation_id: match.id, comment_id: commentId, commenter_id: fromId, media_id: mediaId, status: "skipped", error: "opted_out" });
    return { skipped: "opted_out" };
  }

  // Rate limit: 200 sends/hour/org.
  const since = new Date(Date.now() - 3_600_000).toISOString();
  const { count } = await admin
    .from("message_log")
    .select("*", { count: "exact", head: true })
    .eq("org_id", match.org_id)
    .eq("status", "sent")
    .gte("sent_at", since);
  if ((count ?? 0) >= HOURLY_LIMIT) {
    await logMessage(admin, { org_id: match.org_id, automation_id: match.id, comment_id: commentId, commenter_id: fromId, media_id: mediaId, status: "skipped", error: "rate_limited" });
    return { skipped: "rate_limited" };
  }

  // Send the private reply.
  if (!template) return { skipped: "no_template" };
  const ruleSort = template.sort ?? 0;
  const token = decrypt(account.access_token_enc as string);
  // Prefer the multi-card carousel; fall back to a single card from legacy fields.
  let cards: Card[] =
    template.cards && template.cards.length
      ? template.cards
      : [{ title: template.body, image_url: template.image_url, buttons: template.buttons ?? [] }];
  // Convert remind buttons to postback payloads.
  cards = cards.map((c) => ({
    ...c,
    buttons: (c.buttons ?? []).map((b) =>
      b.remind ? { label: b.label, payload: `remind:${match.id}:${ruleSort}` } : b
    ),
  }));
  // Rewrite link buttons to tracked /r/<id> redirects so we can count taps.
  cards = await wrapTrackedLinks(admin, match.org_id, match.id, cards);

  try {
    if (template.opening_message) {
      // Send a teaser DM + button; tapping it delivers the cards (via postback).
      await sendPrivateReply(igUserId, token, commentId, [
        { title: template.opening_message, buttons: [{ label: template.opening_button || "Get it", payload: `cards:${match.id}:${ruleSort}` }] },
      ]);
    } else {
      await sendPrivateReply(igUserId, token, commentId, cards);
    }
    const publicReply = pickVariant(template.public_reply_text);
    if (publicReply) {
      await replyToComment(commentId, token, publicReply).catch(() => {});
    }
    await logMessage(admin, { org_id: match.org_id, automation_id: match.id, comment_id: commentId, commenter_id: fromId, media_id: mediaId, status: "sent" });
    await admin
      .from("contacts")
      .upsert(
        { org_id: match.org_id, ig_account_id: account.id, commenter_id: fromId, username: fromUsername },
        { onConflict: "ig_account_id,commenter_id" }
      );
    return { sent: true };
  } catch (e) {
    const msg = String(e);
    // Truly permanent — never retry. 2534025 = comment invalid for private reply,
    // 2534014 = user not found.
    const permanent = msg.includes("2534025") || msg.includes("2534014");
    // Everything else (incl. Meta's flaky code 2 "Service temporarily unavailable" and
    // 1545133) is usually transient — let BullMQ retry. Don't log a failed row on these
    // non-final attempts, or the per-comment dedupe would block the retry.
    if (!permanent && !ctx?.lastAttempt) throw e;

    await logMessage(admin, { org_id: match.org_id, automation_id: match.id, comment_id: commentId, commenter_id: fromId, media_id: mediaId, status: "failed", error: msg });
    // Recover blocked DMs: when the DM was ultimately refused, post the public "link in bio" reply.
    const blocked = msg.includes("2534025") || msg.includes("1545133") || msg.includes("1545041");
    const fallback = blocked ? pickVariant(template.fallback_reply) : null;
    if (fallback) await replyToComment(commentId, token, fallback).catch(() => {});
    return { failed: permanent ? "ig_permanent" : "ig_failed" };
  }
}

// Quick-reply (postback) handler: cards / reply / remind buttons.
export async function handlePostback(data: PostbackJob) {
  const { igUserId, senderId, payload } = data;
  if (!senderId || !payload) return { skipped: "empty" };

  const admin = createAdminClient();
  const { data: account } = await admin
    .from("instagram_accounts")
    .select("org_id, access_token_enc")
    .eq("ig_user_id", igUserId)
    .maybeSingle();
  if (!account) return { skipped: "no_account" };
  const token = decrypt(account.access_token_enc as string);

  // Opening-DM button → deliver that rule's cards as a DM. Payload: cards:<automationId>:<sort>
  if (payload.startsWith("cards:")) {
    const [automationId, sortStr] = payload.slice("cards:".length).split(":");
    const { data: tmpl } = await admin
      .from("dm_templates")
      .select("cards, body, image_url, buttons")
      .eq("automation_id", automationId)
      .eq("sort", sortStr ? Number(sortStr) : 0)
      .maybeSingle();
    if (!tmpl) return { skipped: "no_template" };
    const tcards = (tmpl.cards as Card[] | null) ?? [];
    let cards: Card[] = tcards.length
      ? tcards
      : [{ title: tmpl.body as string, image_url: (tmpl.image_url as string | null) ?? null, buttons: (tmpl.buttons as Card["buttons"]) ?? [] }];
    cards = await wrapTrackedLinks(admin, account.org_id as string, automationId, cards);
    await sendCardsToUser(igUserId, token, senderId, cards);
    return { sent: true };
  }

  // Quick-reply button → send the canned text.
  if (payload.startsWith("reply:")) {
    const text = payload.slice("reply:".length).trim();
    if (!text) return { skipped: "empty" };
    await sendMessage(igUserId, token, senderId, text);
    return { sent: true };
  }

  // Remind button → enqueue a delayed (12h) reminder job. Payload: remind:<automationId>:<sort>
  if (payload.startsWith("remind:")) {
    const [automationId, sortStr] = payload.slice("remind:".length).trim().split(":");
    if (!automationId) return { skipped: "empty" };
    await reminderQueue.add(
      "reminder",
      { igUserId, senderId, automationId, sort: sortStr ? Number(sortStr) : 0 },
      { delay: REMINDER_DELAY_MS }
    );
    return { scheduled: true };
  }

  return { skipped: "unknown_payload" };
}

// Delayed 12-hour reminder: re-send the automation's cards to the user.
export async function handleReminder(data: ReminderJob) {
  const { igUserId, senderId, automationId, sort } = data;
  const admin = createAdminClient();

  const { data: tmpl } = await admin
    .from("dm_templates")
    .select("cards, body, image_url, buttons")
    .eq("automation_id", automationId)
    .eq("sort", sort ?? 0)
    .maybeSingle();
  if (!tmpl) return { skipped: "no_template" };

  const { data: account } = await admin
    .from("instagram_accounts")
    .select("org_id, access_token_enc")
    .eq("ig_user_id", igUserId)
    .maybeSingle();
  if (!account) return { skipped: "no_account" };

  const token = decrypt(account.access_token_enc as string);
  const tcards = (tmpl.cards as Card[] | null) ?? [];
  let cards: Card[] = tcards.length
    ? tcards
    : [{ title: tmpl.body as string, image_url: (tmpl.image_url as string | null) ?? null, buttons: (tmpl.buttons as Card["buttons"]) ?? [] }];
  cards = cards.map((c) => ({
    ...c,
    buttons: (c.buttons ?? []).map((b) =>
      b.remind ? { label: b.label, payload: `remind:${automationId}:${sort ?? 0}` } : b
    ),
  }));
  cards = await wrapTrackedLinks(admin, account.org_id as string, automationId, cards);

  await sendCardsToUser(igUserId, token, senderId, cards);
  return { sent: true };
}

// Refresh long-lived IG tokens nearing expiry (daily maintenance job).
export async function refreshTokens() {
  const admin = createAdminClient();
  const soon = new Date(Date.now() + 7 * 86_400_000).toISOString();
  const { data: accounts } = await admin
    .from("instagram_accounts")
    .select("id, access_token_enc")
    .lt("token_expires_at", soon);

  let refreshed = 0;
  for (const a of accounts ?? []) {
    try {
      const r = await refreshLongLivedToken(decrypt(a.access_token_enc as string));
      await admin
        .from("instagram_accounts")
        .update({
          access_token_enc: encrypt(r.access_token),
          token_expires_at: new Date(Date.now() + r.expires_in * 1000).toISOString(),
        })
        .eq("id", a.id);
      refreshed++;
    } catch {
      /* skip; will retry next run */
    }
  }
  return { refreshed };
}

// AI DM Assistant: classify an inbound DM and auto-reply in the brand's voice.
export async function handleAiDm(data: AiDmJob) {
  const { igUserId, senderId, text } = data;
  if (!text?.trim()) return { skipped: "empty" };
  const admin = createAdminClient();

  // Resolve the account + its org.
  const { data: account } = await admin
    .from("instagram_accounts")
    .select("org_id, username, access_token_enc")
    .eq("ig_user_id", igUserId)
    .maybeSingle();
  if (!account) return { skipped: "no_account" };

  // Don't reply to the brand's own messages.
  if (senderId === igUserId) return { skipped: "self" };

  // AI settings for this org — only run when explicitly enabled.
  const { data: s } = await admin.from("ai_settings").select("*").eq("org_id", account.org_id).maybeSingle();
  if (!s?.enabled) return { skipped: "ai_disabled" };

  const token = decrypt(account.access_token_enc as string);

  // Optional test allowlist: when set, only reply to these usernames (fail-closed).
  const allow = ((s.test_senders as string[] | null) ?? []).map((u) => u.toLowerCase().replace(/^@/, ""));
  if (allow.length) {
    const username = (await getSenderUsername(senderId, token))?.toLowerCase();
    if (!username || !allow.includes(username)) return { skipped: "not_allowlisted", username: username ?? null };
  }

  // Org name for brand voice.
  const { data: org } = await admin.from("organizations").select("name").eq("id", account.org_id).maybeSingle();

  // Prefer the structured Product Catalog (stock-aware); fall back to the freeform text.
  const catalog = await buildCatalogText(admin, account.org_id);
  const products = catalog || (s.products ?? undefined);

  const log = (row: Record<string, unknown>) =>
    admin.from("ai_messages").insert({ org_id: account.org_id, ig_account_id: igUserId, sender_id: senderId, inbound_text: text.slice(0, 1000), ...row });

  try {
    const ai = await generateDmReply(text, {
      brandName: org?.name || account.username || "our store",
      tone: s.tone ?? undefined,
      language: s.language ?? undefined,
      emojis: s.emojis ?? true,
      products,
      customInstructions: s.custom_instructions ?? undefined,
    });

    await sendMessage(igUserId, token, senderId, ai.reply);
    await log({ intent: ai.intent, ai_reply: ai.reply, escalated: ai.escalate, status: "sent" });
    return { sent: true, intent: ai.intent, escalated: ai.escalate };
  } catch (e) {
    await log({ status: "failed", error: String(e) });
    throw e; // transient (Claude/IG hiccup) → BullMQ retries
  }
}
