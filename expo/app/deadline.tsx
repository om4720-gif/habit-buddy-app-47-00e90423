import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DateField, SegmentedControl } from "@/components/native";
import { EmptyNote, LoadFailed, RowsSkeleton } from "@/components/ritual/parts";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { createDeadline, listDeadlines, listUniversity, updateDeadline } from "@/lib/api.gen";
import { dayKey, fromDayKey } from "@/lib/dates";
import { readable } from "@/lib/layout";
import { useLoad } from "@/lib/use-load";

type Kind = "assignment" | "quiz";

async function loadForm(id: string | undefined) {
  if (id) {
    const { deadlines } = await listDeadlines();
    return { deadline: deadlines.find((d) => d.id === id) ?? null, courses: [] };
  }
  const { courses } = await listUniversity();
  return { deadline: null, courses: courses.map((c) => ({ id: c.id, name: c.name })) };
}

export default function DeadlineScreen() {
  const params = useLocalSearchParams<{ id?: string; kind?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { data, failed, loading, reload } = useLoad(`deadline-${params.id ?? "new"}`, () => loadForm(params.id));
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<Kind>(params.kind === "quiz" ? "quiz" : "assignment");
  const [due, setDue] = useState(() => new Date());
  const [courseId, setCourseId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const existing = data?.deadline;

  useEffect(() => {
    if (!existing) return;
    setTitle(existing.title);
    setKind(existing.kind === "quiz" ? "quiz" : "assignment");
    setDue(fromDayKey(existing.dueDate.slice(0, 10)));
  }, [existing]);

  const save = async () => {
    if (!title.trim()) {
      setProblem("Give it a title first.");
      return;
    }
    if (!params.id && !courseId) {
      setProblem("Choose the course it belongs to.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      if (params.id) await updateDeadline({ deadlineId: params.id, title: title.trim(), kind, dueDate: dayKey(due) });
      else await createDeadline({ courseId: courseId ?? "", title: title.trim(), kind, dueDate: dayKey(due) });
      router.back();
    } catch {
      setProblem("Couldn't save that. Check your connection and try again.");
      setBusy(false);
    }
  };

  const missing = Boolean(params.id) && data !== null && !existing;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <Stack.Screen options={{ title: params.id ? "Edit deadline" : kind === "quiz" ? "New quiz" : "New assignment" }} />
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 16 }}
      >
        {loading ? <RowsSkeleton rows={3} /> : null}
        {failed ? <LoadFailed what="this deadline" onRetry={() => void reload()} /> : null}
        {missing ? <EmptyNote>This deadline is no longer in your list.</EmptyNote> : null}
        {data && !missing ? (
          <>
            <SegmentedControl
              options={[
                { label: "Assignment", value: "assignment" },
                { label: "Quiz", value: "quiz" },
              ]}
              value={kind}
              onChange={setKind}
            />
            <Input accessibilityLabel="Title" placeholder="Title, such as Quiz 2" value={title} onChangeText={setTitle} maxLength={120} />
            {existing?.courseName ? <Text className="text-[15px] leading-[20px] text-muted-foreground">{existing.courseName}</Text> : null}
            {!params.id ? (
              <View className="gap-stack">
                <Text className="text-[13px] leading-[18px] text-muted-foreground">Course</Text>
                {data.courses.length === 0 ? <EmptyNote>Add a course in Uni first, then come back.</EmptyNote> : null}
                <View className="flex-row flex-wrap gap-stack">
                  {data.courses.map((course) => {
                    const on = course.id === courseId;
                    return (
                      <Pressable
                        key={course.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: on }}
                        onPress={() => setCourseId(course.id)}
                        className={
                          on
                            ? "min-h-[44px] justify-center rounded-control bg-primary px-inset"
                            : "min-h-[44px] justify-center rounded-control bg-card px-inset active:bg-secondary"
                        }
                      >
                        <Text className={on ? "text-[15px] leading-[20px] text-primary-foreground" : "text-[15px] leading-[20px] text-foreground"}>
                          {course.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : null}
            <DateField label="Due date" value={due} onChange={setDue} />
            {problem ? <Text className="text-[15px] leading-[20px] text-destructive">{problem}</Text> : null}
            <Button disabled={busy} className="min-h-[50px]" onPress={() => void save()}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </>
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
