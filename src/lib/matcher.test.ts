import { describe, it, expect } from "vitest";
import { matchesMedia, matchesKeyword, commentMatches, isOptOut, renderDm } from "./matcher";

describe("matchesMedia", () => {
  it("matches any post when scope is 'any'", () => {
    expect(matchesMedia("any", null, "m1")).toBe(true);
    expect(matchesMedia("any", "m1", "m2")).toBe(true);
  });
  it("matches only the specific media id", () => {
    expect(matchesMedia("specific", "m1", "m1")).toBe(true);
    expect(matchesMedia("specific", "m1", "m2")).toBe(false);
    expect(matchesMedia("specific", null, "m1")).toBe(false);
  });
});

describe("matchesKeyword", () => {
  it("mode 'any' always matches", () => {
    expect(matchesKeyword("whatever", "any", [])).toBe(true);
  });
  it("'contains' is case-insensitive substring", () => {
    expect(matchesKeyword("I want the LINK pls", "contains", ["link"])).toBe(true);
    expect(matchesKeyword("nope", "contains", ["link"])).toBe(false);
  });
  it("'exact' matches the whole trimmed comment", () => {
    expect(matchesKeyword("  Link ", "exact", ["link"])).toBe(true);
    expect(matchesKeyword("link please", "exact", ["link"])).toBe(false);
  });
  it("contains/exact with no keywords never matches", () => {
    expect(matchesKeyword("link", "contains", [])).toBe(false);
    expect(matchesKeyword("link", "exact", [])).toBe(false);
  });
});

describe("commentMatches", () => {
  const trig = { media_scope: "specific" as const, media_id: "m1", keyword_mode: "contains" as const, keywords: ["price"] };
  it("requires both media and keyword to match", () => {
    expect(commentMatches(trig, { text: "what's the price?", mediaId: "m1" })).toBe(true);
    expect(commentMatches(trig, { text: "what's the price?", mediaId: "m2" })).toBe(false);
    expect(commentMatches(trig, { text: "love it", mediaId: "m1" })).toBe(false);
  });
});

describe("isOptOut", () => {
  it("detects opt-out keywords regardless of case/space", () => {
    expect(isOptOut("STOP")).toBe(true);
    expect(isOptOut(" unsubscribe ")).toBe(true);
    expect(isOptOut("stop it now")).toBe(false);
  });
});

describe("renderDm", () => {
  it("appends buttons as labeled links", () => {
    const out = renderDm({ body: "Here you go", buttons: [{ label: "Shop", url: "https://x.com" }] });
    expect(out).toContain("Here you go");
    expect(out).toContain("Shop: https://x.com");
  });
  it("returns just the body when no buttons", () => {
    expect(renderDm({ body: "hi" })).toBe("hi");
  });
});
