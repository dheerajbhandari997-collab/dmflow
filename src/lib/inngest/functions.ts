import { inngest, type CommentEventData, type PostbackEventData, type ReminderEventData } from "./client";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt, encrypt } from "@/lib/crypto";
import {
  sendPrivateReply,
  sendCardsToUser,
  sendMessage,
  replyToComment,
  refreshLongLivedToken,
  type Card,
} from "@/lib/instagram";
import { commentMatches, type KeywordMode, type MediaScope } from "@/lib/matcher";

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
export const processComment = inngest.createFunction(
  {
    id: "process-comment",
    concurrency: { limit: 5 },
    throttle: { limit: 2, period: "1s", key: "event.data.igUserId" }, // IG cap: ~2 msg calls/sec/account
    triggers: [{ event: "ig/comment.received" }],
  },
  async ({ event }) => {
    const { igUserId, commentId, text, fromId, fromUsername, mediaId } = event.data as CommentEventData;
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
      await logMessage(admin, { org_id: match.org_id, automation_id: match.id, comment_id: commentId, commenter_id: fromId, media_id: mediaId, status: "failed", error: String(e) });
      throw e; // let Inngest retry transient failures
    }
  }
);

// Refresh long-lived IG tokens nearing expiry (daily).
export const refreshTokens = inngest.createFunction(
  { id: "refresh-ig-tokens", triggers: [{ cron: "0 3 * * *" }] },
  async () => {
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
);

// Quick-reply (postback) handler: when a user taps a "reply" button, send the
// canned text back to them. Payload format: "reply:<text>".
export const processPostback = inngest.createFunction(
  { id: "process-postback", concurrency: { limit: 5 }, triggers: [{ event: "ig/postback.received" }] },
  async ({ event }) => {
    const { igUserId, senderId, payload } = event.data as PostbackEventData;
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

    // Remind button → emit a reminder event; the handler sleeps 12h then sends.
    if (payload.startsWith("remind:")) {
      const automationId = payload.slice("remind:".length).trim();
      if (!automationId) return { skipped: "empty" };
      await inngest.send({
        name: "ig/reminder.send",
        data: { igUserId, senderId, automationId },
      });
      return { scheduled: true };
    }

    return { skipped: "unknown_payload" };
  }
);

// Delayed 12-hour reminder: wait 12h, then re-send the automation's cards.
export const sendReminder = inngest.createFunction(
  { id: "send-reminder", triggers: [{ event: "ig/reminder.send" }] },
  async ({ event, step }) => {
    const { igUserId, senderId, automationId } = event.data as ReminderEventData;

    // Durable 12-hour wait — survives restarts; resumes exactly once.
    await step.sleep("wait-12h", "12h");

    const admin = createAdminClient();

    // Fetch the automation's template + cards.
    const { data: tmpl } = await admin
      .from("dm_templates")
      .select("cards, body, image_url, buttons")
      .eq("automation_id", automationId)
      .maybeSingle();
    if (!tmpl) return { skipped: "no_template" };

    // Fetch the account token.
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
    // Convert remind buttons to postback payloads.
    cards = cards.map((c) => ({
      ...c,
      buttons: (c.buttons ?? []).map((b) =>
        b.remind ? { label: b.label, payload: `remind:${automationId}` } : b
      ),
    }));

    try {
      await sendCardsToUser(igUserId, token, senderId, cards);
      return { sent: true };
    } catch (e) {
      console.error("Reminder send failed:", e);
      throw e;
    }
  }
);
