import { createAdminClient } from "@/lib/supabase/admin";
import { verifySignature } from "@/lib/instagram";
import { inngest } from "@/lib/inngest/client";
import { NextResponse } from "next/server";

type CommentChange = {
  field: string;
  value?: {
    id?: string;
    text?: string;
    from?: { id?: string; username?: string };
    media?: { id?: string };
  };
};
type WebhookBody = { entry?: { id?: string; changes?: CommentChange[] }[] };

export const runtime = "nodejs";

// Meta webhook verification handshake.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");
  if (mode === "subscribe" && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return new Response(challenge ?? "", { status: 200 });
  }
  return new Response("Forbidden", { status: 403 });
}

// Inbound comment events. Verify signature, store raw, ack fast.
// (Phase 2 will emit an Inngest event here to run the comment→DM pipeline.)
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifySignature(raw, request.headers.get("x-hub-signature-256"))) {
    return new Response("invalid signature", { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response("bad json", { status: 400 });
  }

  const admin = createAdminClient();
  await admin.from("events_raw").insert({ payload });

  // Normalize comment changes → one pipeline event per comment.
  const body = payload as WebhookBody;
  const events = [];
  for (const entry of body.entry ?? []) {
    const igUserId = entry.id;
    for (const change of entry.changes ?? []) {
      if (change.field !== "comments" || !change.value?.id || !igUserId) continue;
      const v = change.value;
      events.push({
        name: "ig/comment.received" as const,
        data: {
          igUserId,
          commentId: v.id!,
          text: v.text ?? "",
          fromId: v.from?.id ?? "",
          fromUsername: v.from?.username ?? null,
          mediaId: v.media?.id ?? "",
        },
      });
    }
  }
  if (events.length) await inngest.send(events);

  return NextResponse.json({ ok: true });
}
