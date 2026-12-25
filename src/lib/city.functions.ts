import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { calculateRewardPoints, POINTS } from "@/lib/reward-points";

export { POINTS };

export const getCityProgress = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const supabase = context.supabase;
  const [habits, lectures, deadlines] = await Promise.all([
    supabase
      .from("habit_completions")
      .select("id", { count: "exact", head: true }),
    supabase
      .from("lectures")
      .select("id", { count: "exact", head: true })
      .eq("completed", true),
    supabase
      .from("deadlines")
      .select("due_date, updated_at")
      .eq("completed", true),
  ]);
  if (habits.error) throw new Error(habits.error.message);
  if (lectures.error) throw new Error(lectures.error.message);
  if (deadlines.error) throw new Error(deadlines.error.message);

  const habitCount = habits.count ?? 0;
  const lectureCount = lectures.count ?? 0;
  const doneDeadlines = deadlines.data ?? [];

  const result = calculateRewardPoints({
    habitCount,
    lectureCount,
    completedDeadlines: doneDeadlines.map((deadline) => ({
      dueDate: deadline.due_date,
      updatedAt: deadline.updated_at,
    })),
  });
  return {
    total: result.total,
    breakdown: result.breakdown,
    counts: result.counts,
  };
});
