export const POINTS = {
  habit: 5,
  lecture: 10,
  assignment: 20,
  earlyPerDay: 5,
  earlyMaxDays: 5,
} as const;

export type CompletedDeadlineForPoints = {
  dueDate: string;
  updatedAt: string;
};

export function calculateRewardPoints({
  habitCount,
  lectureCount,
  completedDeadlines,
}: {
  habitCount: number;
  lectureCount: number;
  completedDeadlines: CompletedDeadlineForPoints[];
}) {
  let earlyBonus = 0;
  let earlyCount = 0;
  for (const deadline of completedDeadlines) {
    const doneOn = Date.parse(deadline.updatedAt.slice(0, 10));
    const due = Date.parse(deadline.dueDate);
    const daysEarly = Math.round((due - doneOn) / 86_400_000);
    if (daysEarly > 0) {
      earlyCount += 1;
      earlyBonus += Math.min(daysEarly, POINTS.earlyMaxDays) * POINTS.earlyPerDay;
    }
  }

  const breakdown = {
    habits: habitCount * POINTS.habit,
    lectures: lectureCount * POINTS.lecture,
    assignments: completedDeadlines.length * POINTS.assignment,
    early: earlyBonus,
  };

  return {
    total: breakdown.habits + breakdown.lectures + breakdown.assignments + breakdown.early,
    breakdown,
    counts: {
      habits: habitCount,
      lectures: lectureCount,
      assignments: completedDeadlines.length,
      early: earlyCount,
    },
  };
}