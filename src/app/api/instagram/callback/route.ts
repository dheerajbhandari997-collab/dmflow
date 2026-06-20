import { getCurrentOrg } from "@/lib/auth";
import {
  exchangeCodeForToken,
  getLongLivedToken,
  getProfile,
  subscribeComments,
} from "@/lib/instagram";
import { createAdminClient } from "@/lib/supabase/admin";
import { encrypt } from "@/lib/crypto";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const fail = (msg: string) =>
    NextResponse.redirect(`${origin}/dashboard/accounts?error=${encodeURIComponent(msg)}`);

  const org = await getCurrentOrg();
  if (!org) return NextResponse.redirect(`${origin}/login`);
  if (!code || state !== org.id) return fail("Authorization failed");

  try {
    const short = await exchangeCodeForToken(code);
    const long = await getLongLivedToken(short.access_token);
    const profile = await getProfile(long.access_token);

    const admin = createAdminClient();
    const igUserId = String(profile.user_id);
    await admin.from("instagram_accounts").upsert(
      {
        org_id: org.id,
        ig_user_id: igUserId,
        username: profile.username,
        access_token_enc: encrypt(long.access_token),
        token_expires_at: new Date(Date.now() + long.expires_in * 1000).toISOString(),
      },
      { onConflict: "ig_user_id" }
    );

    // Subscribe to comment webhooks (best-effort; surfaced in UI if it fails).
    try {
      await subscribeComments(igUserId, long.access_token);
      await admin.from("instagram_accounts").update({ webhook_subscribed: true }).eq("ig_user_id", igUserId);
    } catch {
      /* leave webhook_subscribed=false; user can retry */
    }

    return NextResponse.redirect(`${origin}/dashboard/accounts?connected=1`);
  } catch (e) {
    return fail(e instanceof Error ? e.message : "Connection failed");
  }
}
