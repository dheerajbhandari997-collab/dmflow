"use server";

import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function saveAiSettings(formData: FormData) {
  const org = await requireOrg();
  const supabase = await createClient();
  await supabase.from("ai_settings").upsert(
    {
      org_id: org.id,
      enabled: formData.get("enabled") === "on",
      tone: String(formData.get("tone") || "friendly"),
      language: String(formData.get("language") || "auto"),
      emojis: formData.get("emojis") === "on",
      products: String(formData.get("products") || ""),
      custom_instructions: String(formData.get("custom_instructions") || ""),
      test_senders: String(formData.get("test_senders") || "")
        .split(/[\s,]+/).map((x) => x.trim().replace(/^@/, "").toLowerCase()).filter(Boolean),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "org_id" }
  );
  revalidatePath("/dashboard/ai");
}
