import { createClient } from "@/lib/supabase/server";
import { decrypt } from "@/lib/crypto";

export type MediaItem = {
  accountId: string;
  username: string | null;
  id: string;
  permalink: string;
  caption: string;
  mediaType: string;
  imageUrl: string | null;
  likeCount: number | null;
  commentsCount: number | null;
  timestamp: string | null;
};

// Fetches recent media (posts/reels) for all of the org's connected accounts,
// so automation forms can offer a post picker instead of raw media IDs.
export async function getOrgMedia(): Promise<MediaItem[]> {
  const supabase = await createClient();
  const { data: accounts } = await supabase
    .from("instagram_accounts")
    .select("id, username, access_token_enc");

  const out: MediaItem[] = [];
  for (const a of accounts ?? []) {
    if (!a.access_token_enc) continue;
    try {
      const token = decrypt(a.access_token_enc as string);
      const res = await fetch(
        `https://graph.instagram.com/v24.0/me/media?fields=id,permalink,media_type,caption,media_url,thumbnail_url,like_count,comments_count,timestamp&limit=50&access_token=${encodeURIComponent(token)}`
      );
      const json = await res.json();
      for (const m of json.data ?? []) {
        out.push({
          accountId: a.id,
          username: a.username,
          id: m.id,
          permalink: m.permalink,
          caption: (m.caption ?? "").replace(/\s+/g, " ").slice(0, 80),
          mediaType: m.media_type,
          imageUrl: m.thumbnail_url ?? m.media_url ?? null,
          likeCount: typeof m.like_count === "number" ? m.like_count : null,
          commentsCount: typeof m.comments_count === "number" ? m.comments_count : null,
          timestamp: m.timestamp ?? null,
        });
      }
    } catch {
      /* skip accounts whose token can't be used right now */
    }
  }
  return out;
}
