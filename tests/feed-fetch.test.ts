import { describe, expect, it } from "bun:test";

import { checkFeedUrl } from "../src/lib/feed-fetch.server";

describe("checkFeedUrl", () => {
  it("accepts user-specific feed paths on GUC Grade Garden", () => {
    const result = checkFeedUrl("https://guc-grade-garden.lovable.app/api/grades?token=private-token");

    expect(result.ok).toBe(true);
  });

  it("rejects feed URLs that could direct server requests elsewhere", () => {
    const urls = [
      "https://example.com/api/grades",
      "https://guc-grade-garden.lovable.app.attacker.test/api/grades",
      "http://guc-grade-garden.lovable.app/api/grades",
      "https://guc-grade-garden.lovable.app:8443/api/grades",
    ];

    for (const url of urls) {
      expect(checkFeedUrl(url).ok).toBe(false);
    }
  });
});