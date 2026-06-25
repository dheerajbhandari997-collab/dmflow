// Pure rule-matching logic for automations. No I/O — unit-testable.

export type KeywordMode = "any" | "contains" | "exact";
export type MediaScope = "any" | "specific";

export function matchesMedia(
  scope: MediaScope,
  mediaId: string | null,
  commentMediaId: string,
  mediaIds?: string[] | null
): boolean {
  if (scope === "any") return true;
  // Prefer the multi-post list; fall back to the single media_id for older automations.
  const ids = mediaIds && mediaIds.length ? mediaIds : mediaId ? [mediaId] : [];
  return ids.includes(commentMediaId);
}

export function matchesKeyword(commentText: string, mode: KeywordMode, keywords: string[]): boolean {
  if (mode === "any") return true;
  const text = (commentText ?? "").toLowerCase().trim();
  const kws = keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);
  if (kws.length === 0) return false; // contains/exact with no keywords never matches
  if (mode === "exact") return kws.some((k) => text === k);
  return kws.some((k) => text.includes(k)); // contains
}

// True when the comment contains any of the negative keywords (then it's excluded).
export function hasNegativeKeyword(commentText: string, negativeKeywords?: string[] | null): boolean {
  const neg = (negativeKeywords ?? []).map((k) => k.toLowerCase().trim()).filter(Boolean);
  if (neg.length === 0) return false;
  const text = (commentText ?? "").toLowerCase();
  return neg.some((k) => text.includes(k));
}

// True when a comment should trigger this automation's trigger config.
export function commentMatches(
  trigger: { media_scope: MediaScope; media_id: string | null; media_ids?: string[] | null; keyword_mode: KeywordMode; keywords: string[]; negative_keywords?: string[] | null },
  comment: { text: string; mediaId: string }
): boolean {
  return (
    matchesMedia(trigger.media_scope, trigger.media_id, comment.mediaId, trigger.media_ids) &&
    !hasNegativeKeyword(comment.text, trigger.negative_keywords) &&
    matchesKeyword(comment.text, trigger.keyword_mode, trigger.keywords)
  );
}

// Opt-out keywords a commenter can use to stop receiving DMs.
const OPT_OUT = new Set(["stop", "unsubscribe", "optout", "opt out", "opt-out"]);
export function isOptOut(text: string): boolean {
  return OPT_OUT.has((text ?? "").toLowerCase().trim());
}

// Renders the DM body: template text + any link buttons appended as labeled links.
export function renderDm(template: { body: string; buttons?: { label: string; url: string }[] }): string {
  let s = template.body ?? "";
  const buttons = template.buttons ?? [];
  if (buttons.length) s += "\n\n" + buttons.map((b) => `👉 ${b.label}: ${b.url}`).join("\n");
  return s.trim();
}
