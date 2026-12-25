import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers } from "@/lib/api-route";

const inputSchema = z.object({ date: z.iso.date(), category: z.enum(["general", "german"]).optional() });
const outputSchema = z.object({
  habits: z.array(
    z.object({
      id: z.uuid(),
      name: z.string(),
      description: z.string().nullable(),
      category: z.string(),
      completed: z.boolean(),
      streak: z.number().int().nonnegative(),
    }),
  ),
  deadlines: z.array(
    z.object({
      id: z.uuid(),
      title: z.string(),
      kind: z.string(),
      dueDate: z.iso.date(),
      courseName: z.string().nullable(),
    }),
  ),
});

export const Route = createFileRoute("/api/public/ritual/today")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getToday",
        input: inputSchema,
        output: outputSchema,
        handler: async ({ input, supabase }) => {
          let habitQuery = supabase
            .from("habits")
            .select("id, name, description, category, created_at")
            .eq("archived", false)
            .order("created_at", { ascending: true });
          if (input.category) habitQuery = habitQuery.eq("category", input.category);
          const { data: habits, error: habitError } = await habitQuery;
          if (habitError) throw habitError;

          const ids = (habits ?? []).map((habit) => habit.id);
          const completions =
            ids.length > 0
              ? await supabase
                  .from("habit_completions")
                  .select("habit_id, completed_date")
                  .in("habit_id", ids)
                  .lte("completed_date", input.date)
                  .gte("completed_date", (() => {
                    const start = new Date(`${input.date}T00:00:00.000Z`);
                    start.setUTCDate(start.getUTCDate() - 364);
                    return start.toISOString().slice(0, 10);
                  })())
                  .order("completed_date", { ascending: true })
              : { data: [], error: null };
          if (completions.error) throw completions.error;

          const datesByHabit = new Map<string, Set<string>>();
          for (const completion of completions.data ?? []) {
            const dates = datesByHabit.get(completion.habit_id) ?? new Set<string>();
            dates.add(completion.completed_date);
            datesByHabit.set(completion.habit_id, dates);
          }

          const habitEntries = (habits ?? []).map((habit) => {
            const dates = datesByHabit.get(habit.id) ?? new Set<string>();
            const completed = dates.has(input.date);
            const streakFrom = new Date(`${input.date}T00:00:00.000Z`);
            if (!completed) streakFrom.setUTCDate(streakFrom.getUTCDate() - 1);
            let streak = 0;
            while (dates.has(streakFrom.toISOString().slice(0, 10))) {
              streak += 1;
              streakFrom.setUTCDate(streakFrom.getUTCDate() - 1);
            }
            return {
              id: habit.id,
              name: habit.name,
              description: habit.description,
              category: habit.category ?? "general",
              completed,
              streak,
            };
          });

          const { data: deadlines, error: deadlineError } = await supabase
            .from("deadlines")
            .select("id, title, kind, due_date, courses(name)")
            .eq("completed", false)
            .order("due_date", { ascending: true })
            .limit(3);
          if (deadlineError) throw deadlineError;

          return {
            habits: habitEntries,
            deadlines: (deadlines ?? []).map((deadline) => ({
              id: deadline.id,
              title: deadline.title,
              kind: deadline.kind,
              dueDate: deadline.due_date,
              courseName: deadline.courses?.name ?? null,
            })),
          };
        },
      }),
    ),
  },
});