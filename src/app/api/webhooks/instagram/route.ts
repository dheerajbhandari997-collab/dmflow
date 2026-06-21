import { createAdminClient } from "@/lib/supabase/admin";
import { verifySignature } from "@/lib/instagram";
import { commentQueue, postbackQueue, aiDmQueue, type CommentJob, type PostbackJob, type AiDmJob } from "@/lib/queue/queues";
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
type Messaging = {
  sender?: { id?: string };
  recipient?: { id?: string };
  postback?: { payload?: string; title?: string };
  message?: { mid?: string; text?: string; is_echo?: boolean };
};
type WebhookBody = { entry?: { id?: string; changes?: CommentChange[]; messaging?: Messaging[] }[] };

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

// Inbound comment + postback events. Verify signature, store raw, enqueue, ack fast.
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

  // Normalize → enqueue: comments (changes) + postbacks + inbound DMs (messaging).
  const body = payload as WebhookBody;
  const comments: CommentJob[] = [];
  const postbacks: PostbackJob[] = [];
  const aiDms: AiDmJob[] = [];
  for (const entry of body.entry ?? []) {
    const igUserId = entry.id;
    if (!igUserId) continue;

    for (const change of entry.changes ?? []) {
      const v = change.value;
      if (change.field !== "comments" || !v?.id) continue;
      comments.push({
        igUserId,
        commentId: v.id,
        text: v.text ?? "",
        fromId: v.from?.id ?? "",
        fromUsername: v.from?.username ?? null,
        mediaId: v.media?.id ?? "",
      });
    }

    for (const m of entry.messaging ?? []) {
      if (m.postback?.payload && m.sender?.id) {
        postbacks.push({ igUserId, senderId: m.sender.id, payload: m.postback.payload });
        continue;
      }
      // Inbound text DM (ignore echoes of our own outbound messages).
      if (m.message?.text && m.message.mid && m.sender?.id && !m.message.is_echo && m.sender.id !== igUserId) {
        aiDms.push({ igUserId, senderId: m.sender.id, text: m.message.text, mid: m.message.mid });
      }
    }
  }

  // Dedupe comment jobs by commentId so retries/duplicate webhooks collapse to one job.
  if (comments.length) {
    await commentQueue.addBulk(
      comments.map((data) => ({ name: "comment", data, opts: { jobId: `c_${data.commentId}` } }))
    );
  }
  if (postbacks.length) {
    await postbackQueue.addBulk(postbacks.map((data) => ({ name: "postback", data })));
  }
  // Dedupe DM jobs by message id (mid).
  if (aiDms.length) {
    await aiDmQueue.addBulk(aiDms.map((data) => ({ name: "aiDm", data, opts: { jobId: `m_${data.mid}` } })));
  }

  return NextResponse.json({ ok: true });
}
