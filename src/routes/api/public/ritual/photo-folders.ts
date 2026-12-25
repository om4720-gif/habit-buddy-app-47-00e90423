import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiDelete, apiGet, apiHandlers, apiPost } from "@/lib/api-route";

export const Route = createFileRoute("/api/public/ritual/photo-folders")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listCoursePhotoFolders",
        input: z.object({ courseId: z.uuid() }),
        output: z.object({ folders: z.array(z.object({ id: z.uuid(), name: z.string() })) }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("course_photo_folders")
            .select("id, name")
            .eq("course_id", input.courseId)
            .order("name", { ascending: true });
          if (error) throw error;
          return { folders: data ?? [] };
        },
      }),
      apiPost({
        name: "createCoursePhotoFolder",
        input: z.object({ courseId: z.uuid(), name: z.string().trim().min(1).max(80) }),
        output: z.object({ id: z.uuid(), name: z.string() }),
        handler: async ({ input, supabase }) => {
          const { data: course, error: courseError } = await supabase
            .from("courses")
            .select("id")
            .eq("id", input.courseId)
            .maybeSingle();
          if (courseError) throw courseError;
          if (!course) throw apiError(404, "Course not found");
          const { data, error } = await supabase
            .from("course_photo_folders")
            .insert({ course_id: input.courseId, name: input.name })
            .select("id, name")
            .single();
          if (error) throw error;
          return data;
        },
      }),
      apiDelete({
        name: "deleteCoursePhotoFolder",
        input: z.object({ folderId: z.uuid() }),
        output: z.object({ success: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { data: folder, error: readError } = await supabase
            .from("course_photo_folders")
            .select("id, course_id, name")
            .eq("id", input.folderId)
            .maybeSingle();
          if (readError) throw readError;
          if (!folder) throw apiError(404, "Photo folder not found");
          const { error: updateError } = await supabase
            .from("course_photos")
            .update({ folder_name: null })
            .eq("course_id", folder.course_id)
            .eq("folder_name", folder.name);
          if (updateError) throw updateError;
          const { error } = await supabase.from("course_photo_folders").delete().eq("id", folder.id);
          if (error) throw error;
          return { success: true };
        },
      }),
    ),
  },
});