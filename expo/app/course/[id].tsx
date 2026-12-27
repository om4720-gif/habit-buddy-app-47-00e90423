import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { FlatList, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SymbolView } from "expo-symbols";

import { CheckRow, EmptyNote, LoadFailed, RowsSkeleton, SectionTitle, StudiedBar } from "@/components/ritual/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { listUniversity, toggleStudyItem } from "@/lib/api.gen";
import { success } from "@/lib/haptics";
import { readable } from "@/lib/layout";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

const order = (kind: string) => (kind === "lecture" ? 0 : 1);

export default function CourseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const colors = useThemeColors();
  const toast = useToast();
  const { data, failed, loading, reload, update } = useLoad(`course-${id}`, listUniversity);
  const course = data?.courses.find((c) => c.id === id);
  const items = [...(course?.items ?? [])].sort(
    (a, b) => order(a.kind) - order(b.kind) || a.title.localeCompare(b.title, undefined, { numeric: true }),
  );
  const count = (kind: string) => {
    const of = items.filter((item) => item.kind === kind);
    return { done: of.filter((item) => item.completed).length, total: of.length };
  };

  const setDone = (itemId: string, completed: boolean) =>
    update((now) => ({
      courses: now.courses.map((c) => (c.id === id ? { ...c, items: c.items.map((i) => (i.id === itemId ? { ...i, completed } : i)) } : c)),
    }));

  const toggle = async (itemId: string, completed: boolean) => {
    setDone(itemId, completed);
    try {
      await toggleStudyItem({ itemId, completed });
      if (completed) success();
    } catch {
      setDone(itemId, !completed);
      toast.show({ message: "Couldn't save that. Try again." });
    }
  };

  const add = (kind: "lecture" | "tutorial") => router.push({ pathname: "/add", params: { kind, courseId: id } });

  return (
    <>
      <Stack.Screen options={{ title: course?.name ?? "Course" }} />
      <FlatList
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 24 }}
        data={items}
        keyExtractor={(item) => item.id}
        renderItem={({ item, index }) => {
          const first = index === 0 || items[index - 1].kind !== item.kind;
          const last = index === items.length - 1 || items[index + 1].kind !== item.kind;
          return (
            <View>
              {first ? <SectionTitle>{item.kind === "lecture" ? "Lectures" : "Tutorials"}</SectionTitle> : null}
              <CheckRow
                done={item.completed}
                title={item.title}
                detail={item.completed ? "Studied" : "Not studied yet"}
                toggleLabel={`Mark ${item.title} ${item.completed ? "not studied" : "studied"}`}
                onToggle={() => void toggle(item.id, !item.completed)}
                last={last}
              />
            </View>
          );
        }}
        ListHeaderComponent={
          <View>
            {loading ? <RowsSkeleton /> : null}
            {failed ? <LoadFailed what="this course" onRetry={() => void reload()} /> : null}
            {data && !course ? <EmptyNote>This course is no longer in your list.</EmptyNote> : null}
            {course ? (
              <View className="flex-row gap-inset">
                <StudiedBar label="Lectures" {...count("lecture")} />
                <StudiedBar label="Tutorials" {...count("tutorial")} />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={course ? <EmptyNote>Lectures and tutorials you add show here to tick off once studied.</EmptyNote> : undefined}
        ListFooterComponent={
          course ? (
            <View className="mt-inset gap-item">
              <View className="flex-row gap-item">
                <Button variant="tinted" className="flex-1" onPress={() => add("lecture")}>
                  Add lecture
                </Button>
                <Button variant="tinted" className="flex-1" onPress={() => add("tutorial")}>
                  Add tutorial
                </Button>
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: "/photos/[id]", params: { id } })}
                className="mt-inset min-h-[56px] flex-row items-center gap-item rounded-card bg-card px-inset active:bg-secondary"
              >
                <SymbolView {...symbolProps("photo.on.rectangle")} size={24} tintColor={colors.primary} />
                <Text className="flex-1 text-[17px] leading-[22px] text-foreground">Class photos</Text>
                <SymbolView {...symbolProps("chevron.right")} size={16} tintColor={colors.mutedForeground} />
              </Pressable>
            </View>
          ) : undefined
        }
      />
    </>
  );
}
