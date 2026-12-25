import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiHandlers, apiGet, apiPatch } from "@/lib/api-route";

const settingsSchema = z.object({ agentName: z.string().trim().min(1).max(30), habitPageName: z.string().trim().min(1).max(30) });

export const Route = createFileRoute("/api/public/ritual/settings")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getUserSettings",
        output: settingsSchema,
        handler: async ({ supabase }) => {
          const { data, error } = await supabase
            .from("user_settings")
            .select("agent_name, habit_page_name")
            .maybeSingle();
          if (error) throw error;
          return {
            agentName: data?.agent_name ?? "Mero",
            habitPageName: data?.habit_page_name ?? "Main habit",
          };
        },
      }),
      apiPatch({
        name: "updateUserSettings",
        input: settingsSchema,
        output: z.object({ success: z.boolean() }),
        handler: async ({ input, userId, supabase }) => {
          const { error } = await supabase.from("user_settings").upsert({
            user_id: userId,
            agent_name: input.agentName,
            habit_page_name: input.habitPageName,
            updated_at: new Date().toISOString(),
          });
          if (error) throw error;
          return { success: true };
        },
      }),
    ),
  },
});