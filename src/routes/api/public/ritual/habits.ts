import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiHandlers, apiPatch, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/ritual/habits")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createHabit",
        input: z.object({
          name: z.string().trim().min(1).max(200),
          description: z.string().trim().max(500).optional(),
          category: z.enum(["general", "german"]).default("general"),
        }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("habits")
            .insert({ name: input.name, description: input.description ?? null, category: input.category })
            .select("id")
            .single();
          if (error) throw error;
          return { id: data.id };
        },
      }),
      apiPatch({
        name: "toggleHabit",
        input: z.object({ habitId: z.uuid(), date: z.iso.date(), completed: z.boolean() }),
        output: z.object({ completed: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { data: existing, error: readError } = await supabase
            .from("habit_completions")
            .select("id")
            .eq("habit_id", input.habitId)
            .eq("completed_date", input.date)
            .limit(1)
            .maybeSingle();
          if (readError) throw readError;

          if (input.completed && !existing) {
            const { error } = await supabase
              .from("habit_completions")
              .insert({ habit_id: input.habitId, completed_date: input.date });
            if (error) throw error;
          } else if (!input.completed && existing) {
            const { error } = await supabase
              .from("habit_completions")
              .delete()
              .eq("habit_id", input.habitId)
              .eq("completed_date", input.date);
            if (error) throw error;
          } else if (!existing) {
            throw apiError(404, "Habit not found");
          }
          return { completed: input.completed };
        },
      }),
    ),
  },
});