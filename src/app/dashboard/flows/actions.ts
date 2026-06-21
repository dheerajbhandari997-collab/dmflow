"use server";

import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export async function createFlow() {
  const org = await requireOrg();
  const supabase = await createClient();
  const { data } = await supabase
    .from("flows")
    .insert({ org_id: org.id, name: "Untitled flow" })
    .select("id")
    .single();
  if (data?.id) redirect(`/dashboard/flows/${data.id}`);
  redirect("/dashboard/flows");
}

export async function saveFlow(formData: FormData) {
  await requireOrg();
  const supabase = await createClient();
  const id = String(formData.get("id"));
  const name = String(formData.get("name") || "Untitled flow");
  const graph = JSON.parse(String(formData.get("graph") || '{"nodes":[],"edges":[]}'));
  const status = String(formData.get("status") || "draft");
  await supabase.from("flows").update({ name, graph, status, updated_at: new Date().toISOString() }).eq("id", id);
  revalidatePath(`/dashboard/flows/${id}`);
  revalidatePath("/dashboard/flows");
  return { ok: true };
}

export async function deleteFlow(formData: FormData) {
  await requireOrg();
  const supabase = await createClient();
  await supabase.from("flows").delete().eq("id", String(formData.get("id")));
  revalidatePath("/dashboard/flows");
  redirect("/dashboard/flows");
}
