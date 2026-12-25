import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiGet, apiPatch, apiPost, withoutUndefined } from "@/lib/api-route";

const deadlineSchema = z.object({
  id: z.uuid(),
  courseId: z.uuid(),
  courseName: z.string().nullable(),
  title: z.string(),
  kind: z.string(),
  dueDate: z.iso.date(),
  completed: z.boolean(),
});

export const Route = createFileRoute("/api/public/ritual/deadlines")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listDeadlines",
        output: z.object({ deadlines: z.array(deadlineSchema) }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase
            .from("deadlines")
            .select("id, course_id, title, kind, due_date, completed, courses(name)")
            .order("due_date", { ascending: true })
            .limit(200);
          if (error) throw error;
          return {
            deadlines: (data ?? []).map((row) => ({
              id: row.id,
              courseId: row.course_id,
              courseName: row.courses?.name ?? null,
              title: row.title,
              kind: row.kind,
              dueDate: row.due_date,
              completed: row.completed,
            })),
          };
        },
      }),
      apiPost({
        name: "createDeadline",
        input: z.object({
          courseId: z.uuid(),
          title: z.string().trim().min(1).max(300),
          kind: z.enum(["assignment", "quiz"]),
          dueDate: z.iso.date(),
        }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("deadlines")
            .insert({ course_id: input.courseId, title: input.title, kind: input.kind, due_date: input.dueDate })
            .select("id")
            .single();
          if (error) throw error;
          return { id: data.id };
        },
      }),
      apiPatch({
        name: "updateDeadline",
        input: z.object({
          deadlineId: z.uuid(),
          title: z.string().trim().min(1).max(300).optional(),
          kind: z.enum(["assignment", "quiz"]).optional(),
          dueDate: z.iso.date().optional(),
          completed: z.boolean().optional(),
        }),
        output: z.object({ success: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { deadlineId, dueDate, ...rest } = input;
          const updates = {
            ...withoutUndefined({
              title: rest.title,
              kind: rest.kind,
              completed: rest.completed,
            }),
            ...(dueDate ? { due_date: dueDate, reminder_sent_at: null } : {}),
            updated_at: new Date().toISOString(),
          };
          const { data, error } = await supabase
            .from("deadlines")
            .update(updates)
            .eq("id", deadlineId)
            .select("id")
            .single();
          if (error) throw error;
          return { success: Boolean(data) };
        },
      }),
    ),
  },
});