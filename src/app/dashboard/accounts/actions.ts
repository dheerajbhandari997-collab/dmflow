"use server";

import { requireOrg } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

// Disconnect an Instagram account (RLS-scoped to the user's org).
// Cascades to its automations via the FK.
export async function disconnectAccount(formData: FormData) {
  await requireOrg();
  const supabase = await createClient();
  const id = String(formData.get("id") ?? "");
  if (id) await supabase.from("instagram_accounts").delete().eq("id", id);
  revalidatePath("/dashboard/accounts");
}
