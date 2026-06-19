"use server";

import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

function parseButtons(raw: string): { label: string; url: string }[] {
  return raw
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [label, url] = l.split("|").map((s) => s.trim());
      return label && url ? { label, url } : null;
    })
    .filter((b): b is { label: string; url: string } => b !== null);
}

export async function createAutomation(formData: FormData) {
  const org = await requireOrg();
  const supabase = await createClient();

  const igAccountId = String(formData.get("ig_account_id") ?? "");
  const name = String(formData.get("name") ?? "").trim() || "Untitled automation";
  const mediaScope = String(formData.get("media_scope") ?? "any");
  const mediaId = String(formData.get("media_id") ?? "").trim() || null;
  const keywordMode = String(formData.get("keyword_mode") ?? "any");
  const keywords = String(formData.get("keywords") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const body = String(formData.get("body") ?? "").trim();
  const publicReply = String(formData.get("public_reply_text") ?? "").trim() || null;
  const imageUrl = String(formData.get("image_url") ?? "").trim() || null;
  const buttons = parseButtons(String(formData.get("buttons") ?? ""));

  const back = (msg: string) => redirect("/dashboard/automations/new?error=" + encodeURIComponent(msg));
  if (!igAccountId) back("Pick an Instagram account");
  if (!body && !imageUrl && buttons.length === 0) back("Add a message, an image, or at least one button");

  const { data: auto, error } = await supabase
    .from("automations")
    .insert({ org_id: org.id, ig_account_id: igAccountId, name, status: "paused" })
    .select("id")
    .single();
  if (error || !auto) back(error?.message ?? "Could not create automation");

  await supabase.from("triggers").insert({
    automation_id: auto!.id,
    media_scope: mediaScope,
    media_id: mediaScope === "specific" ? mediaId : null,
    keyword_mode: keywordMode,
    keywords,
  });
  await supabase.from("dm_templates").insert({
    automation_id: auto!.id,
    body,
    buttons,
    public_reply_text: publicReply,
    image_url: imageUrl,
  });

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
  const body = String(formData.get("body") ?? "").trim();
  const publicReply = String(formData.get("public_reply_text") ?? "").trim() || null;
  const imageUrl = String(formData.get("image_url") ?? "").trim() || null;
  const buttons = parseButtons(String(formData.get("buttons") ?? ""));

  if (!body && !imageUrl && buttons.length === 0)
    redirect(`/dashboard/automations/${id}/edit?error=` + encodeURIComponent("Add a message, an image, or at least one button"));

  await supabase.from("automations").update({ name, ig_account_id: igAccountId }).eq("id", id);
  await supabase
    .from("triggers")
    .update({ media_scope: mediaScope, media_id: mediaScope === "specific" ? mediaId : null, keyword_mode: keywordMode, keywords })
    .eq("automation_id", id);
  await supabase
    .from("dm_templates")
    .update({ body, buttons, public_reply_text: publicReply, image_url: imageUrl })
    .eq("automation_id", id);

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
