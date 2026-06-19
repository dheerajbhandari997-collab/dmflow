import { inngest, type CommentEventData } from "./client";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt, encrypt } from "@/lib/crypto";
import {
  sendPrivateReply,
  replyToComment,
  refreshLongLivedToken,
} from "@/lib/instagram";
import { commentMatches, type KeywordMode, type MediaScope } from "@/lib/matcher";

const HOURLY_LIMIT = 200; // Meta cap: 200 messages/hour/account

type Trigger = { media_scope: MediaScope; media_id: string | null; keyword_mode: KeywordMode; keywords: string[] };
type Template = { body: string; buttons: { label: string; url: string }[]; public_reply_text: string | null; image_url: string | null };
type Automation = { id: string; org_id: string; triggers: Trigger[]; dm_templates: Template[] };

// Comment → DM pipeline. Idempotent (one DM per comment), rate-limited, opt-out aware.
export const processComment = inngest.createFunction(
  { id: "process-comment", concurrency: { limit: 10 }, triggers: [{ event: "ig/comment.received" }] },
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

    // Active automations for this account, with their trigger + template.
    const { data: autos } = await admin
      .from("automations")
      .select("id, org_id, triggers(media_scope, media_id, keyword_mode, keywords), dm_templates(body, buttons, public_reply_text, image_url)")
      .eq("ig_account_id", account.id)
      .eq("status", "active");

    const match = ((autos ?? []) as unknown as Automation[]).find((a) => {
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
      await admin.from("message_log").insert({ org_id: match.org_id, automation_id: match.id, comment_id: commentId, status: "skipped", error: "opted_out" });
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
      await admin.from("message_log").insert({ org_id: match.org_id, automation_id: match.id, comment_id: commentId, status: "skipped", error: "rate_limited" });
      return { skipped: "rate_limited" };
    }

    // Send the private reply.
    const template = match.dm_templates?.[0];
    if (!template) return { skipped: "no_template" };
    const token = decrypt(account.access_token_enc as string);
    const buttons = (template.buttons ?? []) as { label: string; url: string }[];

    try {
      await sendPrivateReply(igUserId, token, commentId, template.body, buttons, template.image_url ?? null);
      if (template.public_reply_text) {
        await replyToComment(commentId, token, template.public_reply_text).catch(() => {});
      }
      await admin.from("message_log").insert({ org_id: match.org_id, automation_id: match.id, comment_id: commentId, status: "sent" });
      await admin
        .from("contacts")
        .upsert(
          { org_id: match.org_id, ig_account_id: account.id, commenter_id: fromId, username: fromUsername },
          { onConflict: "ig_account_id,commenter_id" }
        );
      return { sent: true };
    } catch (e) {
      await admin.from("message_log").insert({ org_id: match.org_id, automation_id: match.id, comment_id: commentId, status: "failed", error: String(e) });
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
