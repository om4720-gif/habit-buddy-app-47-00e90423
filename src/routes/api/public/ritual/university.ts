import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiGet, apiHandlers, apiPatch, apiPost } from "@/lib/api-route";

const courseSchema = z.object({ id: z.uuid(), name: z.string(), code: z.string().nullable(), color: z.string().nullable() });
const itemSchema = z.object({
  id: z.uuid(),
  courseId: z.uuid(),
  title: z.string(),
  kind: z.string(),
  completed: z.boolean(),
  lectureDate: z.iso.date().nullable(),
});

export const Route = createFileRoute("/api/public/ritual/university")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listUniversity",
        output: z.object({ courses: z.array(courseSchema.extend({ items: z.array(itemSchema) })) }),
        handler: async ({ supabase }) => {
          const [courses, items] = await Promise.all([
            supabase.from("courses").select("id, name, code, color").order("name", { ascending: true }),
            supabase
              .from("lectures")
              .select("id, course_id, title, kind, completed, lecture_date")
              .order("created_at", { ascending: true }),
          ]);
          if (courses.error) throw courses.error;
          if (items.error) throw items.error;
          const byCourse = new Map<string, z.infer<typeof itemSchema>[]>();
          for (const row of items.data ?? []) {
            const group = byCourse.get(row.course_id) ?? [];
            group.push({
              id: row.id,
              courseId: row.course_id,
              title: row.title,
              kind: row.kind ?? "lecture",
              completed: row.completed ?? false,
              lectureDate: row.lecture_date,
            });
            byCourse.set(row.course_id, group);
          }
          return {
            courses: (courses.data ?? []).map((course) => ({
              ...course,
              items: byCourse.get(course.id) ?? [],
            })),
          };
        },
      }),
      apiPost({
        name: "createCourse",
        input: z.object({ name: z.string().trim().min(1).max(200), code: z.string().trim().max(100).optional() }),
        output: courseSchema,
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("courses")
            .insert({ name: input.name, code: input.code || null })
            .select("id, name, code, color")
            .single();
          if (error) throw error;
          return data;
        },
      }),
      apiPatch({
        name: "toggleStudyItem",
        input: z.object({ itemId: z.uuid(), completed: z.boolean() }),
        output: z.object({ completed: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("lectures")
            .update({ completed: input.completed, updated_at: new Date().toISOString() })
            .eq("id", input.itemId)
            .select("id")
            .single();
          if (error) throw error;
          if (!data) throw apiError(404, "Study item not found");
          return { completed: input.completed };
        },
      }),
    ),
  },
});