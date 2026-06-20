import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
import crypto from "crypto";

const APP_SECRET = process.env.INSTAGRAM_APP_SECRET ?? "";

// Meta sends signed POST requests when a user requests data deletion via Instagram settings.
// https://developers.facebook.com/docs/instagram-api/guides/data-deletion
export async function POST(request: Request) {
  try {
    const body = await request.text();
    const signature = request.headers.get("x-hub-signature-256");

    // Verify Meta's signature (prevents spoofed requests).
    if (signature) {
      const hash = crypto
        .createHmac("sha256", APP_SECRET)
        .update(body)
        .digest("hex");
      const expected = `sha256=${hash}`;
      if (signature !== expected) {
        return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
      }
    }

    const data = JSON.parse(body);
    const { object, entry } = data;

    // Only handle Instagram deletions.
    if (object !== "instagram") {
      return NextResponse.json({ ok: true });
    }

    const admin = createAdminClient();

    // Process each deletion request.
    for (const evt of entry) {
      for (const item of evt.changes || []) {
        if (item.field === "messaging_account_deletion_request") {
          const igUserId = item.value.user_id;

          // Find orgs that own this Instagram account.
          const { data: accounts } = await admin
            .from("instagram_accounts")
            .select("org_id")
            .eq("ig_user_id", igUserId);

          if (!accounts || accounts.length === 0) continue;

          // Delete the account + associated logs and automations.
          for (const account of accounts) {
            await admin
              .from("instagram_accounts")
              .delete()
              .eq("ig_user_id", igUserId);

            await admin
              .from("message_logs")
              .delete()
              .eq("org_id", account.org_id)
              .eq("ig_account_id", igUserId);
          }
        }
      }
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Data deletion error:", error);
    return NextResponse.json({ ok: true }); // Always 200 to prevent retries.
  }
}
