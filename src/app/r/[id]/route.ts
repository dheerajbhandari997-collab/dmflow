import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");

// Public tracked-link redirect: count the tap, then 302 to the stored destination.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fallback = APP_URL || "https://instagram.com";

  const admin = createAdminClient();
  const { data: link } = await admin.from("tracked_links").select("url").eq("id", id).maybeSingle();

  // Only redirect to a destination we stored ourselves, and only http(s).
  const url = link?.url;
  if (!url || !/^https?:\/\//i.test(url)) return NextResponse.redirect(fallback, 302);

  // Best-effort click count; never block the redirect on it.
  admin.rpc("increment_link_click", { link_id: id }).then(undefined, () => {});

  return NextResponse.redirect(url, 302);
}
