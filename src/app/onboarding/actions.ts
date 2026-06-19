"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

// Creates an org + owner membership + free subscription for the current user.
// Uses the service-role client because RLS blocks direct org/membership inserts.
export async function createOrg(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const name = String(formData.get("name") ?? "").trim() || "My workspace";
  const admin = createAdminClient();

  const { data: org, error } = await admin
    .from("organizations")
    .insert({ name })
    .select("id")
    .single();
  if (error || !org) redirect("/onboarding?error=" + encodeURIComponent(error?.message ?? "Failed to create workspace"));

  await admin.from("memberships").insert({ org_id: org.id, user_id: user.id, role: "owner" });
  await admin.from("subscriptions").insert({ org_id: org.id });

  redirect("/dashboard");
}
