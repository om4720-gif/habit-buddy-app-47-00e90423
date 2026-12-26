import { expect, test } from "bun:test";

import { dayKey, daysUntil, dueLabel, lastDays } from "./dates";

const now = new Date(2026, 11, 26, 16, 53);

test("days are counted on the local calendar", () => {
  expect(dayKey(now)).toBe("2026-12-26");
  expect(daysUntil("2026-12-28", now)).toBe(2);
  expect(daysUntil("2026-12-25", now)).toBe(-1);
});

test("due labels read the way people say them", () => {
  expect(dueLabel("2026-12-26", now)).toBe("Today");
  expect(dueLabel("2026-12-27", now)).toBe("Tomorrow");
  expect(dueLabel("2026-12-29", now)).toBe("In 3 days");
  expect(dueLabel("2026-12-20", now)).toBe("6 days ago");
});

test("the day strip ends today", () => {
  const days = lastDays(7, now).map(dayKey);
  expect(days[0]).toBe("2026-12-20");
  expect(days[6]).toBe("2026-12-26");
});
