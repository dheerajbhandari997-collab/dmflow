"use server";

import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { decrypt } from "@/lib/crypto";
import { commentQueue, type CommentJob } from "@/lib/queue/queues";
import { getMediaComments, getRecentMediaIds } from "@/lib/instagram";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

// Run an automation against EXISTING comments (within the 7-day private-reply window).
// Reuses the live pipeline via Inngest events, so keyword match, per-user-per-post
// dedupe and rate limits all still apply.
export async function runOnExisting(formData: FormData) {
  await requireOrg();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/dashboard/automations");

  const admin = createAdminClient();
  const { data: auto } = await admin
    .from("automations")
    .select("id, triggers(media_scope, media_id, media_ids), instagram_accounts(ig_user_id, access_token_enc)")
    .eq("id", id)
    .maybeSingle();
  const acct = (auto?.instagram_accounts as unknown as { ig_user_id: string; access_token_enc: string } | null) ?? null;
  if (!acct?.access_token_enc) redirect("/dashboard/automations");

  const token = decrypt(acct.access_token_enc);
  const trig = (auto?.triggers as unknown as { media_scope: string; media_id: string | null; media_ids: string[] | null }[])?.[0];
  const specificIds = trig?.media_ids?.length ? trig.media_ids : trig?.media_id ? [trig.media_id] : [];
  const mediaIds = trig?.media_scope === "specific" && specificIds.length ? specificIds : await getRecentMediaIds(token, 10);

  const cutoff = Date.now() - 7 * 86_400_000;
  // Unique per-run suffix so re-running Run now actually re-scans every comment.
  // (Double-DMs are still prevented by the message_log dedupe in handleComment.)
  const runId = Date.now().toString(36);
  const jobs: { name: string; data: CommentJob; opts: { jobId: string } }[] = [];
  for (const mid of mediaIds) {
    for (const c of await getMediaComments(mid, token)) {
      if (c.timestamp && new Date(c.timestamp).getTime() < cutoff) continue;
      jobs.push({
        name: "comment",
        data: {
          igUserId: acct.ig_user_id,
          commentId: c.id,
          text: c.text ?? "",
          fromId: c.from?.id ?? "",
          fromUsername: c.username ?? c.from?.username ?? null,
          mediaId: mid,
        },
        opts: { jobId: `c_${c.id}_${runId}` }, // unique per run (':' is illegal in BullMQ jobId)
      });
    }
  }
  // How many of these comments haven't been DM'd before? (the rest are skipped by dedupe)
  let fresh = jobs.length;
  const commentIds = jobs.map((j) => j.data.commentId);
  if (commentIds.length) {
    const { data: seen } = await admin.from("message_log").select("comment_id").in("comment_id", commentIds);
    const seenSet = new Set((seen ?? []).map((r) => r.comment_id as string));
    fresh = commentIds.filter((id) => !seenSet.has(id)).length;
  }

  if (jobs.length) await commentQueue.addBulk(jobs);
  revalidatePath("/dashboard/automations");
  redirect(`/dashboard/automations?ran=${jobs.length}&fresh=${fresh}`);
}

// Upload a card image to Supabase Storage; returns its public URL.
export async function uploadCardImage(formData: FormData): Promise<{ url?: string; error?: string }> {
  await requireOrg();
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "No file" };
  if (file.size > 5_242_880) return { error: "Max 5MB" };

  const ext = (file.name.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const admin = createAdminClient();
  const { error } = await admin.storage
    .from("card-images")
    .upload(path, new Uint8Array(await file.arrayBuffer()), { contentType: file.type || "image/jpeg" });
  if (error) return { error: error.message };
  return { url: admin.storage.from("card-images").getPublicUrl(path).data.publicUrl };
}

type Button = { label: string; url?: string; reply?: string };
type Card = { title: string; image_url: string | null; buttons: Button[] };
type SupabaseError = { code?: string; message?: string } | null;

const clampStr = (s: unknown, n: number) => (typeof s === "string" ? s.slice(0, n) : "");

// Parse the client-built `cards` JSON payload (max 4 cards, 3 buttons each).
function sanitizeCards(raw: string): Card[] {
  let arr: unknown;
  try {
    arr = JSON.parse(raw || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(arr)) return [];
  return arr
    .slice(0, 4)
    .map((c): Card => {
      const o = (c ?? {}) as Record<string, unknown>;
      const buttons = (Array.isArray(o.buttons) ? o.buttons : [])
        .slice(0, 3)
        .map((b): Button | null => {
          const bo = (b ?? {}) as Record<string, unknown>;
          const label = clampStr(bo.label, 20).trim();
          const url = typeof bo.url === "string" && bo.url.trim() ? bo.url.trim() : undefined;
          const reply = !url && typeof bo.reply === "string" && bo.reply.trim() ? bo.reply.trim() : undefined;
          return label && (url || reply) ? { label, ...(url ? { url } : { reply }) } : null;
        })
        .filter((b): b is Button => b !== null);
      return {
        title: clampStr(o.title, 1000).trim(),
        image_url: typeof o.image_url === "string" && o.image_url ? o.image_url : null,
        buttons,
      };
    })
    .filter((c) => c.title || c.image_url || c.buttons.length);
}

// Keywords come as a JSON array (chips) or fall back to comma-separated text.
function parseKeywords(raw: string): string[] {
  try {
    const a = JSON.parse(raw);
    if (Array.isArray(a)) return a.map(String).map((s) => s.trim()).filter(Boolean);
  } catch {
    /* not json */
  }
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

function legacyTemplatePayload(cards: Card[], publicReply: string | null) {
  return {
    body: cards[0]?.title ?? "",
    buttons: cards[0]?.buttons ?? [],
    image_url: cards[0]?.image_url ?? null,
    public_reply_text: publicReply,
  };
}

function baseTemplatePayload(cards: Card[], publicReply: string | null) {
  return {
    body: cards[0]?.title ?? "",
    buttons: cards[0]?.buttons ?? [],
    public_reply_text: publicReply,
  };
}

function missingOptionalTemplateColumn(error: SupabaseError) {
  return error?.code === "42703";
}

// Extra keyword→DM rules (a compact message + buttons each). The primary rule is sort 0;
// these become sort 1..n, paired trigger + template rows.
type ExtraRule = { keywords: string[]; message: string; buttons: Button[] };

function parseExtraRules(raw: string): ExtraRule[] {
  let arr: unknown;
  try { arr = JSON.parse(raw || "[]"); } catch { return []; }
  if (!Array.isArray(arr)) return [];
  return arr
    .slice(0, 10)
    .map((r): ExtraRule | null => {
      const o = (r ?? {}) as Record<string, unknown>;
      const keywords = Array.isArray(o.keywords) ? o.keywords.map(String).map((s) => s.trim()).filter(Boolean) : [];
      const message = clampStr(o.message, 1000).trim();
      const buttons = (Array.isArray(o.buttons) ? o.buttons : [])
        .slice(0, 3)
        .map((b): Button | null => {
          const bo = (b ?? {}) as Record<string, unknown>;
          const label = clampStr(bo.label, 20).trim();
          const url = typeof bo.url === "string" && bo.url.trim() ? bo.url.trim() : undefined;
          const reply = !url && typeof bo.reply === "string" && bo.reply.trim() ? bo.reply.trim() : undefined;
          return label && (url || reply) ? { label, ...(url ? { url } : { reply }) } : null;
        })
        .filter((b): b is Button => b !== null);
      return keywords.length && (message || buttons.length) ? { keywords, message, buttons } : null;
    })
    .filter((r): r is ExtraRule => r !== null);
}

async function insertExtraRules(
  supabase: Awaited<ReturnType<typeof createClient>>,
  automationId: string,
  shared: { media_scope: string; media_id: string | null; media_ids: string[]; negative_keywords: string[] },
  rules: ExtraRule[]
) {
  for (let i = 0; i < rules.length; i++) {
    const r = rules[i];
    const sort = i + 1;
    await supabase.from("triggers").insert({
      automation_id: automationId,
      media_scope: shared.media_scope,
      media_id: shared.media_scope === "specific" ? shared.media_id : null,
      media_ids: shared.media_scope === "specific" ? shared.media_ids : [],
      keyword_mode: "contains",
      keywords: r.keywords,
      negative_keywords: shared.negative_keywords,
      sort,
    });
    await supabase.from("dm_templates").insert({
      automation_id: automationId,
      body: r.message,
      buttons: r.buttons,
      image_url: null,
      public_reply_text: null,
      fallback_reply: null,
      cards: [{ title: r.message, image_url: null, buttons: r.buttons }],
      opening_message: null,
      opening_button: null,
      sort,
    });
  }
}

export async function createAutomation(formData: FormData) {
  const org = await requireOrg();
  const supabase = await createClient();

  const igAccountId = String(formData.get("ig_account_id") ?? "");
  const name = String(formData.get("name") ?? "").trim() || "Untitled automation";
  const mediaScope = String(formData.get("media_scope") ?? "any");
  const mediaIds = parseKeywords(String(formData.get("media_ids") ?? "")).slice(0, 3);
  const mediaId = mediaIds[0] ?? (String(formData.get("media_id") ?? "").trim() || null);
  const keywordMode = String(formData.get("keyword_mode") ?? "any");
  const keywords = parseKeywords(String(formData.get("keywords") ?? ""));
  const negativeKeywords = parseKeywords(String(formData.get("negative_keywords") ?? ""));
  const publicReply = String(formData.get("public_reply_text") ?? "").trim() || null;
  const fallbackReply = String(formData.get("fallback_reply") ?? "").trim() || null;
  const openingMessage = String(formData.get("opening_message") ?? "").trim() || null;
  const openingButton = String(formData.get("opening_button") ?? "").trim() || null;
  const cards = sanitizeCards(String(formData.get("cards") ?? ""));
  const extraRules = parseExtraRules(String(formData.get("extra_rules") ?? ""));

  const back = (msg: string) => redirect("/dashboard/automations/new?error=" + encodeURIComponent(msg));
  if (!igAccountId) back("Pick an Instagram account");
  if (cards.length === 0) back("Add at least one card (message, image, or a button)");

  const { data: auto, error } = await supabase
    .from("automations")
    .insert({ org_id: org.id, ig_account_id: igAccountId, name, status: "paused" })
    .select("id")
    .single();
  if (error || !auto) back(error?.message ?? "Could not create automation");

  const { error: triggerError } = await supabase.from("triggers").insert({
    automation_id: auto!.id,
    media_scope: mediaScope,
    media_id: mediaScope === "specific" ? mediaId : null,
    media_ids: mediaScope === "specific" ? mediaIds : [],
    keyword_mode: keywordMode,
    keywords,
    negative_keywords: negativeKeywords,
    sort: 0,
  });
  if (triggerError) back(triggerError.message);

  const templatePayload = legacyTemplatePayload(cards, publicReply);
  const { error: templateError } = await supabase.from("dm_templates").insert({
    automation_id: auto!.id,
    ...templatePayload,
    cards,
    fallback_reply: fallbackReply,
    opening_message: openingMessage,
    opening_button: openingButton,
    sort: 0,
  });
  if (missingOptionalTemplateColumn(templateError)) {
    const { error: legacyError } = await supabase.from("dm_templates").insert({
      automation_id: auto!.id,
      ...templatePayload,
    });
    if (missingOptionalTemplateColumn(legacyError)) {
      const { error: baseError } = await supabase.from("dm_templates").insert({
        automation_id: auto!.id,
        ...baseTemplatePayload(cards, publicReply),
      });
      if (baseError) back(baseError.message);
    } else if (legacyError) {
      back(legacyError.message);
    }
  } else if (templateError) {
    back(templateError.message);
  }

  if (extraRules.length)
    await insertExtraRules(supabase, auto!.id, { media_scope: mediaScope, media_id: mediaId, media_ids: mediaIds, negative_keywords: negativeKeywords }, extraRules);

  redirect("/dashboard/automations");
}

export async function updateAutomation(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/dashboard/automations");

  const name = String(formData.get("name") ?? "").trim() || "Untitled automation";
  const igAccountId = String(formData.get("ig_account_id") ?? "");
  const mediaScope = String(formData.get("media_scope") ?? "any");
  const mediaIds = parseKeywords(String(formData.get("media_ids") ?? "")).slice(0, 3);
  const mediaId = mediaIds[0] ?? (String(formData.get("media_id") ?? "").trim() || null);
  const keywordMode = String(formData.get("keyword_mode") ?? "any");
  const keywords = parseKeywords(String(formData.get("keywords") ?? ""));
  const negativeKeywords = parseKeywords(String(formData.get("negative_keywords") ?? ""));
  const publicReply = String(formData.get("public_reply_text") ?? "").trim() || null;
  const fallbackReply = String(formData.get("fallback_reply") ?? "").trim() || null;
  const openingMessage = String(formData.get("opening_message") ?? "").trim() || null;
  const openingButton = String(formData.get("opening_button") ?? "").trim() || null;
  const cards = sanitizeCards(String(formData.get("cards") ?? ""));
  const extraRules = parseExtraRules(String(formData.get("extra_rules") ?? ""));

  if (cards.length === 0)
    redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent("Add at least one card (message, image, or a button)"));

  const { error: automationError } = await supabase.from("automations").update({ name, ig_account_id: igAccountId }).eq("id", id);
  if (automationError) redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(automationError.message));

  // Update only the primary rule (sort 0); extra rules are re-synced below.
  const { error: triggerError } = await supabase
    .from("triggers")
    .update({ media_scope: mediaScope, media_id: mediaScope === "specific" ? mediaId : null, media_ids: mediaScope === "specific" ? mediaIds : [], keyword_mode: keywordMode, keywords, negative_keywords: negativeKeywords })
    .eq("automation_id", id)
    .eq("sort", 0);
  if (triggerError) redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(triggerError.message));

  const templatePayload = legacyTemplatePayload(cards, publicReply);
  const { error: templateError } = await supabase
    .from("dm_templates")
    .update({
      ...templatePayload,
      cards,
      fallback_reply: fallbackReply,
      opening_message: openingMessage,
      opening_button: openingButton,
    })
    .eq("automation_id", id)
    .eq("sort", 0);
  if (missingOptionalTemplateColumn(templateError)) {
    const { error: legacyError } = await supabase.from("dm_templates").update(templatePayload).eq("automation_id", id).eq("sort", 0);
    if (missingOptionalTemplateColumn(legacyError)) {
      const { error: baseError } = await supabase.from("dm_templates").update(baseTemplatePayload(cards, publicReply)).eq("automation_id", id).eq("sort", 0);
      if (baseError) redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(baseError.message));
    } else if (legacyError) {
      redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(legacyError.message));
    }
  } else if (templateError) {
    redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(templateError.message));
  }

  // Re-sync extra rules (sort ≥ 1): clear and re-insert from the form.
  await supabase.from("triggers").delete().eq("automation_id", id).gte("sort", 1);
  await supabase.from("dm_templates").delete().eq("automation_id", id).gte("sort", 1);
  if (extraRules.length)
    await insertExtraRules(supabase, id, { media_scope: mediaScope, media_id: mediaId, media_ids: mediaIds, negative_keywords: negativeKeywords }, extraRules);

  revalidatePath("/dashboard/automations");
  redirect("/dashboard/automations");
}

// Clone an automation (paused) with its trigger + DM template.
export async function duplicateAutomation(formData: FormData) {
  const org = await requireOrg();
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/dashboard/automations");

  // RLS scopes this to the user's org, so they can only copy their own.
  const { data: src } = await supabase
    .from("automations")
    .select("name, ig_account_id, triggers(media_scope, media_id, media_ids, keyword_mode, keywords, negative_keywords, sort), dm_templates(body, buttons, public_reply_text, fallback_reply, image_url, cards, opening_message, opening_button, sort)")
    .eq("id", id)
    .maybeSingle();
  if (!src) redirect("/dashboard/automations");

  const { data: dup, error } = await supabase
    .from("automations")
    .insert({ org_id: org.id, ig_account_id: src!.ig_account_id, name: `${src!.name} (copy)`, status: "paused" })
    .select("id")
    .single();
  if (error || !dup) redirect("/dashboard/automations");

  // Copy every rule (all trigger + template rows, preserving their sort).
  const trigs = (src!.triggers as unknown as Record<string, unknown>[]) ?? [];
  if (trigs.length) await supabase.from("triggers").insert(trigs.map((t) => ({ ...t, automation_id: dup.id })));
  const tmpls = (src!.dm_templates as unknown as Record<string, unknown>[]) ?? [];
  if (tmpls.length) await supabase.from("dm_templates").insert(tmpls.map((t) => ({ ...t, automation_id: dup.id })));

  revalidatePath("/dashboard/automations");
  redirect("/dashboard/automations");
}

export async function toggleStatus(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  const current = String(formData.get("status") ?? "");
  await supabase
    .from("automations")
    .update({ status: current === "active" ? "paused" : "active" })
    .eq("id", id);
  revalidatePath("/dashboard/automations");
}

export async function deleteAutomation(formData: FormData) {
  const supabase = await createClient();
  await supabase.from("automations").delete().eq("id", String(formData.get("id") ?? ""));
  revalidatePath("/dashboard/automations");
}
