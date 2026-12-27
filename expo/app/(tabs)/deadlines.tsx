import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, View } from "react-native";

import { CheckRow, EmptyNote, LoadFailed, RowsSkeleton, ScreenTitle } from "@/components/ritual/parts";
import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { listDeadlines, updateDeadline, type ListDeadlinesOutput } from "@/lib/api.gen";
import { daysUntil, dueLabel } from "@/lib/dates";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useTabScreenPadding } from "@/lib/tab-insets";
import { useLoad } from "@/lib/use-load";

type Deadline = ListDeadlinesOutput["deadlines"][number];
type Kind = "assignment" | "quiz";

export default function DeadlinesScreen() {
  const router = useRouter();
  const pad = useTabScreenPadding();
  const toast = useToast();
  const [kind, setKind] = useState<Kind>("assignment");
  const { data, failed, loading, reload, update } = useLoad("deadlines", listDeadlines);

  const setDone = (id: string, completed: boolean) =>
    update((now) => ({ deadlines: now.deadlines.map((d) => (d.id === id ? { ...d, completed } : d)) }));

  const toggle = async (deadline: Deadline) => {
    const completed = !deadline.completed;
    setDone(deadline.id, completed);
    try {
      await updateDeadline({ deadlineId: deadline.id, completed });
      if (completed) success();
    } catch {
      setDone(deadline.id, !completed);
      toast.show({ message: "Couldn't save that. Try again." });
    }
  };

  const rows = (data?.deadlines ?? [])
    .filter((d) => d.kind === kind)
    .sort((a, b) => Number(a.completed) - Number(b.completed) || a.dueDate.localeCompare(b.dueDate));
  const open = rows.filter((d) => !d.completed).length;
  const noun = kind === "quiz" ? "quiz" : "assignment";

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: pad.paddingTop, paddingBottom: pad.paddingBottom + 24 }}
      data={rows}
      keyExtractor={(deadline) => deadline.id}
      renderItem={({ item, index }) => (
        <CheckRow
          done={item.completed}
          title={item.title}
          detail={item.courseName}
          toggleLabel={`Mark ${item.title} ${item.completed ? "not done" : "done"}`}
          onToggle={() => void toggle(item)}
          onPress={() => router.push({ pathname: "/deadline", params: { id: item.id } })}
          last={index === rows.length - 1}
          trailing={
            <Text
              className={
                !item.completed && daysUntil(item.dueDate) <= 2
                  ? "text-[15px] font-semibold leading-[20px] text-primary"
                  : "text-[15px] leading-[20px] text-muted-foreground"
              }
            >
              {dueLabel(item.dueDate)}
            </Text>
          }
        />
      )}
      ListHeaderComponent={
        <View>
          <ScreenTitle title="Deadlines" detail={data ? `${open} still to do` : undefined} />
          <View className="mb-inset">
            <SegmentedControl
              options={[
                { label: "Assignments", value: "assignment" },
                { label: "Quizzes", value: "quiz" },
              ]}
              value={kind}
              onChange={setKind}
            />
          </View>
          {loading ? <RowsSkeleton /> : null}
          {failed ? <LoadFailed what="your deadlines" onRetry={() => void reload()} /> : null}
        </View>
      }
      ListEmptyComponent={data ? <EmptyNote>{`Each ${noun} you add shows here with its due date.`}</EmptyNote> : undefined}
      ListFooterComponent={
        data ? (
          <Button variant="tinted" className="mt-inset" onPress={() => router.push({ pathname: "/deadline", params: { kind } })}>
            {`Add ${noun}`}
          </Button>
        ) : undefined
      }
    />
  );
}
