import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/ritual/study-items")({
  server: {
    handlers: apiHandlers(
      apiPost({
        name: "createStudyItem",
        input: z.object({
          courseId: z.uuid(),
          title: z.string().trim().min(1).max(300),
          kind: z.enum(["lecture", "tutorial"]),
        }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("lectures")
            .insert({ course_id: input.courseId, title: input.title, kind: input.kind })
            .select("id")
            .single();
          if (error) throw error;
          return { id: data.id };
        },
      }),
    ),
  },
});