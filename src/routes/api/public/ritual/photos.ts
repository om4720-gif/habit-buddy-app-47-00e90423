import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiError, apiDelete, apiGet, apiHandlers, apiPost } from "@/lib/api-route";

const photoSchema = z.object({
  id: z.uuid(),
  courseId: z.uuid(),
  folderName: z.string().nullable(),
  tutorialNo: z.number().int().nullable(),
  createdAt: z.iso.datetime({ offset: true }),
  signedUrl: z.string(),
});

export const Route = createFileRoute("/api/public/ritual/photos")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listCoursePhotos",
        input: z.object({ courseId: z.uuid() }),
        output: z.object({ photos: z.array(photoSchema) }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase
            .from("course_photos")
            .select("id, course_id, path, folder_name, tutorial_no, created_at")
            .eq("course_id", input.courseId)
            .order("created_at", { ascending: false })
            .limit(300);
          if (error) throw error;
          const photos = await Promise.all(
            (data ?? []).map(async (photo) => {
              const { data: signed, error: signedError } = await supabase.storage
                .from("course-photos")
                .createSignedUrl(photo.path, 60 * 60);
              if (signedError) throw signedError;
              return {
                id: photo.id,
                courseId: photo.course_id,
                folderName: photo.folder_name,
                tutorialNo: photo.tutorial_no,
                createdAt: photo.created_at,
                signedUrl: signed.signedUrl,
              };
            }),
          );
          return { photos };
        },
      }),
      apiPost({
        name: "uploadCoursePhoto",
        input: z.object({
          courseId: z.uuid(),
          imageBase64: z.string().min(1).max(5_500_000),
          mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
          folderName: z.string().trim().min(1).max(80).optional(),
          tutorialNo: z.number().int().min(1).max(999).optional(),
        }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, userId, supabase }) => {
          const { data: course, error: courseError } = await supabase
            .from("courses")
            .select("id")
            .eq("id", input.courseId)
            .maybeSingle();
          if (courseError) throw courseError;
          if (!course) throw apiError(404, "Course not found");

          if (input.folderName) {
            const { data: folder, error: folderError } = await supabase
              .from("course_photo_folders")
              .select("id")
              .eq("course_id", input.courseId)
              .eq("name", input.folderName)
              .maybeSingle();
            if (folderError) throw folderError;
            if (!folder) throw apiError(404, "Photo folder not found");
          }

          if (!/^[A-Za-z0-9+/]+={0,2}$/.test(input.imageBase64)) throw apiError(400, "Photo data is invalid");
          let bytes: Uint8Array;
          try {
            const decoded = atob(input.imageBase64);
            bytes = Uint8Array.from(decoded, (character) => character.charCodeAt(0));
          } catch {
            throw apiError(400, "Photo data is invalid");
          }
          if (bytes.byteLength > 4 * 1024 * 1024) throw apiError(413, "Choose a smaller photo");

          const path = `${userId}/${input.courseId}/${crypto.randomUUID()}.jpg`;
          const { error: uploadError } = await supabase.storage
            .from("course-photos")
            .upload(path, bytes, { contentType: input.mimeType, upsert: false });
          if (uploadError) throw uploadError;

          const { data: photo, error: insertError } = await supabase
            .from("course_photos")
            .insert({
              course_id: input.courseId,
              path,
              folder_name: input.folderName ?? null,
              tutorial_no: input.tutorialNo ?? null,
            })
            .select("id")
            .single();
          if (insertError) {
            await supabase.storage.from("course-photos").remove([path]);
            throw insertError;
          }
          return { id: photo.id };
        },
      }),
      apiDelete({
        name: "deleteCoursePhoto",
        input: z.object({ photoId: z.uuid() }),
        output: z.object({ success: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { data: photo, error: readError } = await supabase
            .from("course_photos")
            .select("id, path")
            .eq("id", input.photoId)
            .maybeSingle();
          if (readError) throw readError;
          if (!photo) throw apiError(404, "Photo not found");

          const { error: storageError } = await supabase.storage.from("course-photos").remove([photo.path]);
          if (storageError) throw storageError;
          const { error } = await supabase.from("course_photos").delete().eq("id", photo.id);
          if (error) throw error;
          return { success: true };
        },
      }),
    ),
  },
});