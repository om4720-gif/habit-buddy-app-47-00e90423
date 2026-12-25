import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiGet, apiPatch } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/ritual/grades")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listGradeNotifications",
        output: z.object({
          grades: z.array(
            z.object({
              id: z.uuid(),
              courseName: z.string(),
              courseCode: z.string().nullable(),
              title: z.string(),
              score: z.number(),
              maxScore: z.number(),
              receivedAt: z.iso.datetime({ offset: true }),
              readAt: z.iso.datetime({ offset: true }).nullable(),
            }),
          ),
        }),
        handler: async ({ supabase }) => {
          const { data, error } = await supabase
            .from("grade_notifications")
            .select("id, course_name, course_code, grade_title, score, max_score, received_at, read_at")
            .order("received_at", { ascending: false })
            .limit(50);
          if (error) throw error;
          return {
            grades: (data ?? []).map((row) => ({
              id: row.id,
              courseName: row.course_name,
              courseCode: row.course_code,
              title: row.grade_title,
              score: Number(row.score),
              maxScore: Number(row.max_score),
              receivedAt: row.received_at,
              readAt: row.read_at,
            })),
          };
        },
      }),
      apiPatch({
        name: "markGradeRead",
        input: z.object({ gradeId: z.uuid() }),
        output: z.object({ success: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { error } = await supabase
            .from("grade_notifications")
            .update({ read_at: new Date().toISOString() })
            .eq("id", input.gradeId);
          if (error) throw error;
          return { success: true };
        },
      }),
    ),
  },
});