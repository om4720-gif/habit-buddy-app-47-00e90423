import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { createCourse, createHabit, createReward, createStudyItem } from "@/lib/api.gen";
import { readable } from "@/lib/layout";

type Kind = "habit" | "course" | "lecture" | "tutorial" | "reward";

const copy: Record<Kind, { title: string; name: string; second?: string }> = {
  habit: { title: "New habit", name: "Habit, such as Read 20 minutes" },
  course: { title: "New course", name: "Course name", second: "Course code (optional)" },
  lecture: { title: "New lecture", name: "Lecture, such as Lecture 7" },
  tutorial: { title: "New tutorial", name: "Tutorial, such as Tutorial 6" },
  reward: { title: "New reward", name: "Reward, such as Cinema night", second: "Cost in points" },
};

export default function AddScreen() {
  const params = useLocalSearchParams<{ kind?: string; courseId?: string }>();
  const kind: Kind = params.kind && params.kind in copy ? (params.kind as Kind) : "habit";
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState("");
  const [second, setSecond] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const text = copy[kind];

  const save = async () => {
    const title = name.trim();
    if (!title) {
      setProblem("Give it a name first.");
      return;
    }
    const cost = Number(second);
    if (kind === "reward" && (!Number.isInteger(cost) || cost < 1)) {
      setProblem("Enter the cost as a whole number of points.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      if (kind === "habit") await createHabit({ name: title });
      else if (kind === "course") await createCourse({ name: title, code: second.trim() || undefined });
      else if (kind === "reward") await createReward({ title, cost });
      else await createStudyItem({ courseId: params.courseId ?? "", title, kind });
      router.back();
    } catch {
      setProblem("Couldn't save that. Check your connection and try again.");
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={{ title: text.title }} />
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 12 }}
      >
        <Input accessibilityLabel={text.title.replace("New ", "") + " name"} placeholder={text.name} value={name} onChangeText={setName} autoFocus maxLength={120} />
        {text.second ? (
          <Input
            accessibilityLabel={text.second}
            placeholder={text.second}
            value={second}
            onChangeText={setSecond}
            keyboardType={kind === "reward" ? "number-pad" : "default"}
            maxLength={kind === "reward" ? 6 : 30}
          />
        ) : null}
        {problem ? <Text className="text-[15px] leading-[20px] text-destructive">{problem}</Text> : null}
        <Button disabled={busy} className="min-h-[50px]" onPress={() => void save()}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
