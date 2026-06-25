import { createHash } from "crypto";
import type { createAdminClient } from "./supabase/admin";
import type { Card } from "./instagram";

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");

// Deterministic short slug for an (automation, url) pair so repeat sends reuse the
// same tracked link and clicks aggregate.
function slugFor(automationId: string, url: string) {
  return createHash("sha256").update(`${automationId}|${url}`).digest("base64url").slice(0, 10);
}

const isHttp = (u?: string) => !!u && /^https?:\/\//i.test(u);
// Don't double-wrap our own redirect URLs.
const alreadyWrapped = (u: string) => APP_URL && u.startsWith(`${APP_URL}/r/`);

/**
 * Rewrite every http(s) button URL in `cards` to a tracked /r/<slug> redirect and
 * upsert the slug→url mapping. Returns the cards with rewritten URLs. Best-effort:
 * if tracking can't be persisted, the original URLs are kept so DMs still send.
 */
export async function wrapTrackedLinks(
  admin: ReturnType<typeof createAdminClient>,
  orgId: string,
  automationId: string,
  cards: Card[]
): Promise<Card[]> {
  if (!APP_URL) return cards;

  const rows: { id: string; org_id: string; automation_id: string; url: string }[] = [];
  const wrapped = cards.map((c) => ({
    ...c,
    buttons: (c.buttons ?? []).map((b) => {
      const url = b.url;
      if (!isHttp(url) || alreadyWrapped(url!)) return b;
      const id = slugFor(automationId, url!);
      rows.push({ id, org_id: orgId, automation_id: automationId, url: url! });
      return { ...b, url: `${APP_URL}/r/${id}` };
    }),
  }));

  if (rows.length) {
    // Idempotent: same (automation, url) always maps to the same slug.
    await admin.from("tracked_links").upsert(rows, { onConflict: "id", ignoreDuplicates: true });
  }
  return wrapped;
}
