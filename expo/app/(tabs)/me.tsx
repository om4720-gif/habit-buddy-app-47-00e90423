import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, View } from "react-native";

import { EmptyNote, LoadFailed, RowsSkeleton, ScreenTitle, SectionTitle } from "@/components/ritual/parts";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getRewards, getUserSettings, listGradeNotifications, redeemReward, updateUserSettings } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { signOut, useSession } from "@/lib/supabase-auth";
import { useTabScreenPadding } from "@/lib/tab-insets";
import { useLoad } from "@/lib/use-load";

async function loadMe() {
  const [rewards, grades, settings] = await Promise.all([getRewards(), listGradeNotifications(), getUserSettings()]);
  return { rewards, grades: grades.grades, settings };
}

type Me = Awaited<ReturnType<typeof loadMe>>;
type Row =
  | { type: "title"; key: string; title: string }
  | { type: "note"; key: string; text: string }
  | { type: "reward"; key: string; reward: Me["rewards"]["rewards"][number] }
  | { type: "grade"; key: string; grade: Me["grades"][number] };

export default function MeScreen() {
  const router = useRouter();
  const pad = useTabScreenPadding();
  const toast = useToast();
  const { session } = useSession();
  const { data, failed, loading, reload } = useLoad("me", loadMe);
  const [agentName, setAgentName] = useState("");
  const [habitPageName, setHabitPageName] = useState("");
  const [saving, setSaving] = useState(false);
  const loaded = data?.settings;

  useEffect(() => {
    if (!loaded) return;
    setAgentName(loaded.agentName);
    setHabitPageName(loaded.habitPageName);
  }, [loaded]);

  const balance = data?.rewards.balance ?? 0;

  const redeem = async (id: string, title: string) => {
    try {
      await redeemReward({ rewardId: id });
      success();
      toast.show({ message: `${title} redeemed` });
      void reload();
    } catch {
      toast.show({ message: "Couldn't redeem that reward. Try again." });
    }
  };

  const saveNames = async () => {
    if (!agentName.trim() || !habitPageName.trim()) {
      toast.show({ message: "Both names need at least one letter." });
      return;
    }
    setSaving(true);
    try {
      await updateUserSettings({ agentName: agentName.trim(), habitPageName: habitPageName.trim() });
      toast.show({ message: "Names saved" });
    } catch {
      toast.show({ message: "Couldn't save the names. Try again." });
    } finally {
      setSaving(false);
    }
  };

  const rows: Row[] = data
    ? [
        { type: "title", key: "t-rewards", title: "Reward shop" },
        ...(data.rewards.rewards.length === 0
          ? [{ type: "note" as const, key: "n-rewards", text: "Rewards you add show here to buy with your points." }]
          : data.rewards.rewards.map((reward) => ({ type: "reward" as const, key: `r-${reward.id}`, reward }))),
        { type: "title", key: "t-grades", title: "Grades" },
        ...(data.grades.length === 0
          ? [{ type: "note" as const, key: "n-grades", text: "New grades from your university show here." }]
          : data.grades.map((grade) => ({ type: "grade" as const, key: `g-${grade.id}`, grade }))),
      ]
    : [];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <FlatList
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: pad.paddingTop, paddingBottom: pad.paddingBottom + 24 }}
        data={rows}
        keyExtractor={(row) => row.key}
        renderItem={({ item }) => {
          if (item.type === "title") {
            return (
              <View className="flex-row items-end justify-between">
                <View className="flex-1">
                  <SectionTitle>{item.title}</SectionTitle>
                </View>
                {item.key === "t-rewards" ? (
                  <Button variant="ghost" className="mb-inline" onPress={() => router.push({ pathname: "/add", params: { kind: "reward" } })}>
                    Add reward
                  </Button>
                ) : null}
              </View>
            );
          }
          if (item.type === "note") return <EmptyNote>{item.text}</EmptyNote>;
          if (item.type === "reward") {
            const can = balance >= item.reward.cost;
            return (
              <View className="min-h-[56px] flex-row items-center gap-item border-b border-border py-stack">
                <View className="flex-1">
                  <Text className="text-[17px] leading-[22px] text-foreground">{item.reward.title}</Text>
                  <Text className="text-[13px] leading-[18px] text-muted-foreground">
                    {can ? `${item.reward.cost} points` : `${item.reward.cost} points · ${item.reward.cost - balance} more to go`}
                  </Text>
                </View>
                <Button
                  variant="tinted"
                  disabled={!can}
                  accessibilityLabel={`Redeem ${item.reward.title}`}
                  className={can ? "" : "opacity-40"}
                  onPress={() => void redeem(item.reward.id, item.reward.title)}
                >
                  Redeem
                </Button>
              </View>
            );
          }
          return (
            <View className="min-h-[56px] flex-row items-center gap-item border-b border-border py-stack">
              <View className="flex-1">
                <Text className="text-[17px] leading-[22px] text-foreground">{item.grade.title}</Text>
                <Text className="text-[13px] leading-[18px] text-muted-foreground">{item.grade.courseName}</Text>
              </View>
              <Text className="text-[17px] font-semibold leading-[22px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                {`${item.grade.score}/${item.grade.maxScore}`}
              </Text>
            </View>
          );
        }}
        ListHeaderComponent={
          <View>
            <ScreenTitle title="Me" detail={session?.user.email ?? undefined} />
            {loading ? <RowsSkeleton /> : null}
            {failed ? <LoadFailed what="your points and grades" onRetry={() => void reload()} /> : null}
            {data ? (
              <View className="rounded-card bg-card p-inset">
                <Text className="text-[13px] leading-[18px] text-muted-foreground">Points to spend</Text>
                <Text className="text-[48px] font-bold leading-[56px] tracking-tighter text-primary" style={{ fontVariant: ["tabular-nums"] }}>
                  {String(balance)}
                </Text>
                <Text className="text-[13px] leading-[18px] text-muted-foreground">
                  {`${data.rewards.total} earned · ${data.rewards.spent} spent · ${data.rewards.breakdown.early} from finishing early`}
                </Text>
              </View>
            ) : null}
          </View>
        }
        ListFooterComponent={
          <View>
            {data ? (
              <View className="gap-item">
                <SectionTitle>Names</SectionTitle>
                <Text className="-mt-stack text-[13px] leading-[18px] text-muted-foreground">Your assistant's name</Text>
                <Input accessibilityLabel="Assistant name" value={agentName} onChangeText={setAgentName} maxLength={40} />
                <Text className="text-[13px] leading-[18px] text-muted-foreground">Your main habit page's name</Text>
                <Input accessibilityLabel="Main habit page name" value={habitPageName} onChangeText={setHabitPageName} maxLength={40} />
                <Button variant="tinted" disabled={saving} onPress={() => void saveNames()}>
                  {saving ? "Saving…" : "Save names"}
                </Button>
              </View>
            ) : null}
            <Button variant="ghost" className="mt-group" onPress={() => void signOut()}>
              Sign out
            </Button>
          </View>
        }
      />
    </KeyboardAvoidingView>
  );
}
