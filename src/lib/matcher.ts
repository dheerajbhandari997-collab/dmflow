// Pure rule-matching logic for automations. No I/O — unit-testable.

export type KeywordMode = "any" | "contains" | "exact";
export type MediaScope = "any" | "specific";

export function matchesMedia(scope: MediaScope, mediaId: string | null, commentMediaId: string): boolean {
  if (scope === "any") return true;
  return !!mediaId && mediaId === commentMediaId;
}

export function matchesKeyword(commentText: string, mode: KeywordMode, keywords: string[]): boolean {
  if (mode === "any") return true;
  const text = (commentText ?? "").toLowerCase().trim();
  const kws = keywords.map((k) => k.toLowerCase().trim()).filter(Boolean);
  if (kws.length === 0) return false; // contains/exact with no keywords never matches
  if (mode === "exact") return kws.some((k) => text === k);
  return kws.some((k) => text.includes(k)); // contains
}

// True when a comment should trigger this automation's trigger config.
export function commentMatches(
  trigger: { media_scope: MediaScope; media_id: string | null; keyword_mode: KeywordMode; keywords: string[] },
  comment: { text: string; mediaId: string }
): boolean {
  return (
    matchesMedia(trigger.media_scope, trigger.media_id, comment.mediaId) &&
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
