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
    .select("id, triggers(media_scope, media_id), instagram_accounts(ig_user_id, access_token_enc)")
    .eq("id", id)
    .maybeSingle();
  const acct = (auto?.instagram_accounts as unknown as { ig_user_id: string; access_token_enc: string } | null) ?? null;
  if (!acct?.access_token_enc) redirect("/dashboard/automations");

  const token = decrypt(acct.access_token_enc);
  const trig = (auto?.triggers as unknown as { media_scope: string; media_id: string | null }[])?.[0];
  const mediaIds =
    trig?.media_scope === "specific" && trig.media_id ? [trig.media_id] : await getRecentMediaIds(token, 10);

  const cutoff = Date.now() - 7 * 86_400_000;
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
        opts: { jobId: `c_${c.id}` }, // dedupe vs live webhook jobs (':' is illegal in BullMQ jobId)
      });
    }
  }
  if (jobs.length) await commentQueue.addBulk(jobs);
  revalidatePath("/dashboard/automations");
  redirect(`/dashboard/automations?ran=${jobs.length}`);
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

export async function createAutomation(formData: FormData) {
  const org = await requireOrg();
  const supabase = await createClient();

  const igAccountId = String(formData.get("ig_account_id") ?? "");
  const name = String(formData.get("name") ?? "").trim() || "Untitled automation";
  const mediaScope = String(formData.get("media_scope") ?? "any");
  const mediaId = String(formData.get("media_id") ?? "").trim() || null;
  const keywordMode = String(formData.get("keyword_mode") ?? "any");
  const keywords = parseKeywords(String(formData.get("keywords") ?? ""));
  const publicReply = String(formData.get("public_reply_text") ?? "").trim() || null;
  const openingMessage = String(formData.get("opening_message") ?? "").trim() || null;
  const openingButton = String(formData.get("opening_button") ?? "").trim() || null;
  const cards = sanitizeCards(String(formData.get("cards") ?? ""));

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
    keyword_mode: keywordMode,
    keywords,
  });
  if (triggerError) back(triggerError.message);

  const templatePayload = legacyTemplatePayload(cards, publicReply);
  const { error: templateError } = await supabase.from("dm_templates").insert({
    automation_id: auto!.id,
    ...templatePayload,
    cards,
    opening_message: openingMessage,
    opening_button: openingButton,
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

  redirect("/dashboard/automations");
}

export async function updateAutomation(formData: FormData) {
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (!id) redirect("/dashboard/automations");

  const name = String(formData.get("name") ?? "").trim() || "Untitled automation";
  const igAccountId = String(formData.get("ig_account_id") ?? "");
  const mediaScope = String(formData.get("media_scope") ?? "any");
  const mediaId = String(formData.get("media_id") ?? "").trim() || null;
  const keywordMode = String(formData.get("keyword_mode") ?? "any");
  const keywords = parseKeywords(String(formData.get("keywords") ?? ""));
  const publicReply = String(formData.get("public_reply_text") ?? "").trim() || null;
  const openingMessage = String(formData.get("opening_message") ?? "").trim() || null;
  const openingButton = String(formData.get("opening_button") ?? "").trim() || null;
  const cards = sanitizeCards(String(formData.get("cards") ?? ""));

  if (cards.length === 0)
    redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent("Add at least one card (message, image, or a button)"));

  const { error: automationError } = await supabase.from("automations").update({ name, ig_account_id: igAccountId }).eq("id", id);
  if (automationError) redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(automationError.message));

  const { error: triggerError } = await supabase
    .from("triggers")
    .update({ media_scope: mediaScope, media_id: mediaScope === "specific" ? mediaId : null, keyword_mode: keywordMode, keywords })
    .eq("automation_id", id);
  if (triggerError) redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(triggerError.message));

  const templatePayload = legacyTemplatePayload(cards, publicReply);
  const { error: templateError } = await supabase
    .from("dm_templates")
    .update({
      ...templatePayload,
      cards,
      opening_message: openingMessage,
      opening_button: openingButton,
    })
    .eq("automation_id", id);
  if (missingOptionalTemplateColumn(templateError)) {
    const { error: legacyError } = await supabase.from("dm_templates").update(templatePayload).eq("automation_id", id);
    if (missingOptionalTemplateColumn(legacyError)) {
      const { error: baseError } = await supabase.from("dm_templates").update(baseTemplatePayload(cards, publicReply)).eq("automation_id", id);
      if (baseError) redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(baseError.message));
    } else if (legacyError) {
      redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(legacyError.message));
    }
  } else if (templateError) {
    redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent(templateError.message));
  }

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
