import { createFileRoute } from "@tanstack/react-router";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod/v4";

import type { Database } from "@/integrations/supabase/types";
import { apiError, apiDelete, apiGet, apiHandlers, apiPatch, apiPost } from "@/lib/api-route";
import { calculateRewardPoints } from "@/lib/reward-points";

async function getRewardStats(supabase: SupabaseClient<Database>) {
  const [habits, lectures, deadlines, redemptions] = await Promise.all([
    supabase.from("habit_completions").select("id", { count: "exact", head: true }),
    supabase.from("lectures").select("id", { count: "exact", head: true }).eq("completed", true),
    supabase.from("deadlines").select("due_date, updated_at").eq("completed", true),
    supabase.from("reward_redemptions").select("cost, created_at").order("created_at", { ascending: true }),
  ]);
  if (habits.error) throw habits.error;
  if (lectures.error) throw lectures.error;
  if (deadlines.error) throw deadlines.error;
  if (redemptions.error) throw redemptions.error;

  const earned = calculateRewardPoints({
    habitCount: habits.count ?? 0,
    lectureCount: lectures.count ?? 0,
    completedDeadlines: (deadlines.data ?? []).map((deadline) => ({
      dueDate: deadline.due_date,
      updatedAt: deadline.updated_at,
    })),
  });
  const spent = (redemptions.data ?? []).reduce((total, item) => total + item.cost, 0);
  return { earned, spent, balance: earned.total - spent };
}

export const Route = createFileRoute("/api/public/ritual/rewards")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getRewards",
        output: z.object({
          total: z.number(),
          spent: z.number(),
          balance: z.number(),
          breakdown: z.object({ habits: z.number(), lectures: z.number(), assignments: z.number(), early: z.number() }),
          rewards: z.array(z.object({ id: z.uuid(), title: z.string(), cost: z.number() })),
          history: z.array(z.object({ id: z.uuid(), title: z.string(), cost: z.number(), createdAt: z.iso.datetime({ offset: true }) })),
        }),
        handler: async ({ supabase }) => {
          const [stats, rewards, history] = await Promise.all([
            getRewardStats(supabase),
            supabase.from("rewards").select("id, title, cost").order("cost", { ascending: true }).limit(200),
            supabase
              .from("reward_redemptions")
              .select("id, title, cost, created_at")
              .order("created_at", { ascending: false })
              .limit(20),
          ]);
          if (rewards.error) throw rewards.error;
          if (history.error) throw history.error;
          return {
            total: stats.earned.total,
            spent: stats.spent,
            balance: stats.balance,
            breakdown: stats.earned.breakdown,
            rewards: rewards.data ?? [],
            history: (history.data ?? []).map((item) => ({
              id: item.id,
              title: item.title,
              cost: item.cost,
              createdAt: item.created_at,
            })),
          };
        },
      }),
      apiPost({
        name: "createReward",
        input: z.object({ title: z.string().trim().min(1).max(60), cost: z.number().int().min(1).max(100_000) }),
        output: z.object({ id: z.uuid() }),
        handler: async ({ input, supabase }) => {
          const { data, error } = await supabase.from("rewards").insert(input).select("id").single();
          if (error) throw error;
          return { id: data.id };
        },
      }),
      apiPatch({
        name: "redeemReward",
        input: z.object({ rewardId: z.uuid() }),
        output: z.object({ success: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { data: reward, error: rewardError } = await supabase
            .from("rewards")
            .select("id, title, cost")
            .eq("id", input.rewardId)
            .maybeSingle();
          if (rewardError) throw rewardError;
          if (!reward) throw apiError(404, "Reward not found");
          const stats = await getRewardStats(supabase);
          if (stats.balance < reward.cost) throw apiError(409, "Finish a few more things first");
          const { error } = await supabase.from("reward_redemptions").insert({ title: reward.title, cost: reward.cost });
          if (error) throw error;
          return { success: true };
        },
      }),
      apiDelete({
        name: "deleteReward",
        input: z.object({ rewardId: z.uuid() }),
        output: z.object({ success: z.boolean() }),
        handler: async ({ input, supabase }) => {
          const { error } = await supabase.from("rewards").delete().eq("id", input.rewardId);
          if (error) throw error;
          return { success: true };
        },
      }),
    ),
  },
});