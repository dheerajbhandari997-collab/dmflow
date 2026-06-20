import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";

export type Org = { id: string; name: string };

// Returns the signed-in user's first org (or null). RLS ensures they only see their own.
export async function getCurrentOrg(): Promise<Org | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // Two-step (deterministic oldest membership) — avoids nested-join RLS quirks.
  const { data: mem } = await supabase
    .from("memberships")
    .select("org_id, created_at")
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!mem) return null;

  const { data: org } = await supabase
    .from("organizations")
    .select("id, name")
    .eq("id", mem.org_id)
    .maybeSingle();
  return (org as Org) ?? null;
}

// Use in dashboard pages: ensures a user + org, else redirects.
export async function requireOrg(): Promise<Org> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const org = await getCurrentOrg();
  if (!org) redirect("/onboarding");
  return org;
}
