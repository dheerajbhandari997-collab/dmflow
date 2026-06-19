import { createAdminClient } from "@/lib/supabase/admin";
import { verifySignature } from "@/lib/instagram";
import { NextResponse } from "next/server";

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

  // TODO(Phase 2): await inngest.send({ name: "ig/comment.received", data: payload })
  return NextResponse.json({ ok: true });
}
