import { describe, expect, it } from "bun:test";

import { calculateRewardPoints } from "../src/lib/reward-points";

describe("calculateRewardPoints", () => {
  it("awards a larger total when a deadline is completed early", () => {
    const onTime = calculateRewardPoints({
      habitCount: 0,
      lectureCount: 0,
      completedDeadlines: [{ dueDate: "2026-12-25", updatedAt: "2026-12-25T10:00:00Z" }],
    });
    const early = calculateRewardPoints({
      habitCount: 0,
      lectureCount: 0,
      completedDeadlines: [{ dueDate: "2026-12-25", updatedAt: "2026-12-23T10:00:00Z" }],
    });

    expect(early.total).toBeGreaterThan(onTime.total);
    expect(early.counts.early).toBe(1);
  });
});