"use server";

import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

type Button = { label: string; url?: string; reply?: string };
type Card = { title: string; image_url: string | null; buttons: Button[] };
type SupabaseError = { code?: string; message?: string } | null;

// "Label | https://url" → link button; "Label | some text" → quick-reply button.
function parseButtons(raw: string): Button[] {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l): Button | null => {
      const i = l.indexOf("|");
      if (i === -1) return null;
      const labelRaw = l.slice(0, i).trim();
      const value = l.slice(i + 1).trim();
      if (!labelRaw || !value) return null;
      const label = labelRaw.slice(0, 20);
      return /^https?:\/\//i.test(value) ? { label, url: value } : { label, reply: value };
    })
    .filter((b): b is Button => b !== null);
}

const CARD_COUNT = 3;

function parseCards(formData: FormData): Card[] {
  const cards: Card[] = [];
  for (let n = 0; n < CARD_COUNT; n++) {
    const title = String(formData.get(`card${n}_body`) ?? "").trim();
    const image_url = String(formData.get(`card${n}_image`) ?? "").trim() || null;
    const buttons = parseButtons(String(formData.get(`card${n}_buttons`) ?? ""));
    if (title || image_url || buttons.length) cards.push({ title, image_url, buttons });
  }
  return cards;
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
  const keywords = String(formData.get("keywords") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const publicReply = String(formData.get("public_reply_text") ?? "").trim() || null;
  const cards = parseCards(formData);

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
  const keywords = String(formData.get("keywords") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const publicReply = String(formData.get("public_reply_text") ?? "").trim() || null;
  const cards = parseCards(formData);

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
