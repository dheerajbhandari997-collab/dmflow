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
import { reminderQueue, REMINDER_DELAY_MS, type CommentJob, type PostbackJob, type ReminderJob, type AiDmJob } from "./queues";

const HOURLY_LIMIT = 200; // Meta cap: 200 messages/hour/account

type Trigger = { media_scope: MediaScope; media_id: string | null; keyword_mode: KeywordMode; keywords: string[] };
type Template = {
  body: string;
  buttons: { label: string; url?: string; reply?: string; remind?: boolean }[];
  public_reply_text: string | null;
  image_url?: string | null;
  cards?: Card[] | null;
  opening_message?: string | null;
  opening_button?: string | null;
};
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
    .select("id, org_id, triggers(media_scope, media_id, keyword_mode, keywords), dm_templates(body, buttons, public_reply_text, image_url, cards, opening_message, opening_button)")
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
export async function handleComment(data: CommentJob) {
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

  // Active automations for this account, with their trigger + template.
  const autos = await loadActiveAutomations(admin, account.id);
  const match = autos.find((a) => {
    const t = a.triggers?.[0];
    return t ? commentMatches(t, { text, mediaId }) : false;
  });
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
  const template = match.dm_templates?.[0];
  if (!template) return { skipped: "no_template" };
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
      b.remind ? { label: b.label, payload: `remind:${match.id}` } : b
    ),
  }));

  try {
    if (template.opening_message) {
      // Send a teaser DM + button; tapping it delivers the cards (via postback).
      await sendPrivateReply(igUserId, token, commentId, [
        { title: template.opening_message, buttons: [{ label: template.opening_button || "Get it", payload: `cards:${match.id}` }] },
      ]);
    } else {
      await sendPrivateReply(igUserId, token, commentId, cards);
    }
    if (template.public_reply_text) {
      await replyToComment(commentId, token, template.public_reply_text).catch(() => {});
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
    await logMessage(admin, { org_id: match.org_id, automation_id: match.id, comment_id: commentId, commenter_id: fromId, media_id: mediaId, status: "failed", error: msg });
    // Permanent IG errors (ineligible comment, user not found) — don't waste retries.
    // 2534025 = comment invalid for private reply, 2534014 = user not found.
    if (msg.includes("2534025") || msg.includes("2534014")) {
      return { failed: "ig_permanent" };
    }
    throw e; // transient (rate limit, network) → let BullMQ retry
  }
}

// Quick-reply (postback) handler: cards / reply / remind buttons.
export async function handlePostback(data: PostbackJob) {
  const { igUserId, senderId, payload } = data;
  if (!senderId || !payload) return { skipped: "empty" };

  const admin = createAdminClient();
  const { data: account } = await admin
    .from("instagram_accounts")
    .select("access_token_enc")
    .eq("ig_user_id", igUserId)
    .maybeSingle();
  if (!account) return { skipped: "no_account" };
  const token = decrypt(account.access_token_enc as string);

  // Opening-DM button → deliver the automation's cards as a DM.
  if (payload.startsWith("cards:")) {
    const automationId = payload.slice("cards:".length);
    const { data: tmpl } = await admin
      .from("dm_templates")
      .select("cards, body, image_url, buttons")
      .eq("automation_id", automationId)
      .maybeSingle();
    if (!tmpl) return { skipped: "no_template" };
    const tcards = (tmpl.cards as Card[] | null) ?? [];
    const cards: Card[] = tcards.length
      ? tcards
      : [{ title: tmpl.body as string, image_url: (tmpl.image_url as string | null) ?? null, buttons: (tmpl.buttons as Card["buttons"]) ?? [] }];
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

  // Remind button → enqueue a delayed (12h) reminder job.
  if (payload.startsWith("remind:")) {
    const automationId = payload.slice("remind:".length).trim();
    if (!automationId) return { skipped: "empty" };
    await reminderQueue.add(
      "reminder",
      { igUserId, senderId, automationId },
      { delay: REMINDER_DELAY_MS }
    );
    return { scheduled: true };
  }

  return { skipped: "unknown_payload" };
}

// Delayed 12-hour reminder: re-send the automation's cards to the user.
export async function handleReminder(data: ReminderJob) {
  const { igUserId, senderId, automationId } = data;
  const admin = createAdminClient();

  const { data: tmpl } = await admin
    .from("dm_templates")
    .select("cards, body, image_url, buttons")
    .eq("automation_id", automationId)
    .maybeSingle();
  if (!tmpl) return { skipped: "no_template" };

  const { data: account } = await admin
    .from("instagram_accounts")
    .select("access_token_enc")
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
      b.remind ? { label: b.label, payload: `remind:${automationId}` } : b
    ),
  }));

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
