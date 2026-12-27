import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { FlatList, Pressable, View } from "react-native";

import { CheckRow, EmptyNote, LoadFailed, RowsSkeleton, ScreenTitle, SectionTitle } from "@/components/ritual/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { getToday, toggleHabit, type GetTodayOutput } from "@/lib/api.gen";
import { dayKey, dueLabel, lastDays } from "@/lib/dates";
import { success, tick } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { useTabScreenPadding } from "@/lib/tab-insets";
import { useLoad } from "@/lib/use-load";

type Habit = GetTodayOutput["habits"][number];

const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const weekdaysLong = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function TodayScreen() {
  const router = useRouter();
  const pad = useTabScreenPadding();
  const toast = useToast();
  const days = useMemo(() => lastDays(7), []);
  const today = dayKey(new Date());
  const [day, setDay] = useState(today);
  const { data, failed, loading, reload, update } = useLoad(day, () => getToday({ date: day }));

  const toggle = async (habit: Habit) => {
    const completed = !habit.completed;
    const set = (value: boolean) =>
      update((now) => ({ ...now, habits: now.habits.map((h) => (h.id === habit.id ? { ...h, completed: value } : h)) }));
    set(completed);
    try {
      await toggleHabit({ habitId: habit.id, date: day, completed });
      if (completed) success();
      void reload();
    } catch {
      set(!completed);
      toast.show({ message: "Couldn't save that habit. Try again." });
    }
  };

  const habits = data?.habits ?? [];
  const done = habits.filter((h) => h.completed).length;
  const selected = days.find((d) => dayKey(d) === day) ?? days[days.length - 1];
  const title = day === today ? "Today" : weekdaysLong[selected.getDay()];

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: pad.paddingTop, paddingBottom: pad.paddingBottom + 24 }}
      data={habits}
      keyExtractor={(habit) => habit.id}
      renderItem={({ item, index }) => (
        <CheckRow
          done={item.completed}
          title={item.name}
          detail={item.streak > 0 ? `${item.streak} day streak` : item.description}
          toggleLabel={`Mark ${item.name} ${item.completed ? "not done" : "done"}`}
          onToggle={() => void toggle(item)}
          last={index === habits.length - 1}
        />
      )}
      ListHeaderComponent={
        <View>
          <ScreenTitle title={title} detail={data ? `${done} of ${habits.length} habits done` : undefined} />
          <View className="flex-row gap-inline">
            {days.map((d) => {
              const key = dayKey(d);
              const on = key === day;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${weekdaysLong[d.getDay()]} ${d.getDate()}`}
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    tick();
                    setDay(key);
                  }}
                  className={
                    on
                      ? "min-h-[60px] flex-1 items-center justify-center rounded-control bg-primary"
                      : "min-h-[60px] flex-1 items-center justify-center rounded-control bg-card active:bg-secondary"
                  }
                >
                  <Text className={on ? "text-[11px] leading-[14px] text-primary-foreground" : "text-[11px] leading-[14px] text-muted-foreground"}>
                    {weekdays[d.getDay()]}
                  </Text>
                  <Text className={on ? "text-[17px] font-semibold leading-[22px] text-primary-foreground" : "text-[17px] font-semibold leading-[22px] text-foreground"}>
                    {String(d.getDate())}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <SectionTitle>Habits</SectionTitle>
          {loading ? <RowsSkeleton /> : null}
          {failed ? <LoadFailed what="your habits" onRetry={() => void reload()} /> : null}
        </View>
      }
      ListEmptyComponent={data ? <EmptyNote>Your habits will show here to check off each day.</EmptyNote> : undefined}
      ListFooterComponent={
        data ? (
          <View>
            <Button variant="tinted" className="mt-item" onPress={() => router.push({ pathname: "/add", params: { kind: "habit" } })}>
              Add habit
            </Button>
            <SectionTitle>Coming up</SectionTitle>
            {data.deadlines.length === 0 ? <EmptyNote>No quizzes or assignments due soon.</EmptyNote> : null}
            {data.deadlines.map((deadline) => (
              <Pressable
                key={deadline.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/deadline", params: { id: deadline.id } })}
                className="min-h-[56px] flex-row items-center gap-item border-b border-border py-stack active:bg-secondary"
              >
                <View className="flex-1">
                  <Text className="text-[17px] leading-[22px] text-foreground">{deadline.title}</Text>
                  <Text className="text-[13px] leading-[18px] text-muted-foreground">
                    {`${deadline.kind === "quiz" ? "Quiz" : "Assignment"}${deadline.courseName ? ` · ${deadline.courseName}` : ""}`}
                  </Text>
                </View>
                <Text className="text-[15px] font-semibold leading-[20px] text-primary">{dueLabel(deadline.dueDate)}</Text>
              </Pressable>
            ))}
          </View>
        ) : undefined
      }
    />
  );
}
