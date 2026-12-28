export type GpaBand = { label: string; minimum: number; gpaEnd: number };

/**
 * The university's GPA for a course percentage: each letter grade has one fixed value
 * (A+ 0.7, A 1.0, A- 1.3 ...), with no sliding inside a letter's range.
 * `bands` are ordered from the highest minimum to the lowest.
 */
export function gpaForGrade(average: number, bands: GpaBand[]): number | null {
  const band = bands.find((candidate) => average >= candidate.minimum);
  return band ? band.gpaEnd : null;
}

/** Credit hours a course counts for until its own value is saved: every course at the university is 4. */
export const DEFAULT_CREDIT_HOURS = 4;
