import { describe, expect, test } from "bun:test";

import { gpaForGrade } from "../src/lib/gpa";

const bands = [
  { label: "A+", minimum: 94, gpaEnd: 0.7 },
  { label: "A", minimum: 90, gpaEnd: 1.0 },
  { label: "A-", minimum: 86, gpaEnd: 1.3 },
  { label: "F", minimum: 0, gpaEnd: 5.0 },
];

describe("gpaForGrade", () => {
  test("A+ counts as 0.7 anywhere in its range", () => {
    expect(gpaForGrade(94, bands)).toBe(0.7);
    expect(gpaForGrade(100, bands)).toBe(0.7);
  });
  test("A counts as 1 anywhere in its range", () => {
    expect(gpaForGrade(90, bands)).toBe(1);
    expect(gpaForGrade(93.9, bands)).toBe(1);
  });
  test("A- counts as 1.3 anywhere in its range", () => {
    expect(gpaForGrade(86, bands)).toBe(1.3);
    expect(gpaForGrade(89.9, bands)).toBe(1.3);
  });
});

test("every course counts as 4 credit hours unless changed", async () => {
  const { DEFAULT_CREDIT_HOURS } = await import("../src/lib/gpa");
  expect(DEFAULT_CREDIT_HOURS).toBe(4);
});
