import { useRouter } from "expo-router";
import { FlatList, Pressable, View } from "react-native";

import { EmptyNote, LoadFailed, RowsSkeleton, ScreenTitle, StudiedBar } from "@/components/ritual/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { listUniversity } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { useTabScreenPadding } from "@/lib/tab-insets";
import { useLoad } from "@/lib/use-load";

function studied(items: { kind: string; completed: boolean }[], kind: string) {
  const of = items.filter((item) => item.kind === kind);
  return { done: of.filter((item) => item.completed).length, total: of.length };
}

export default function UniScreen() {
  const router = useRouter();
  const pad = useTabScreenPadding();
  const { data, failed, loading, reload } = useLoad("uni", listUniversity);
  const courses = data?.courses ?? [];
  const all = courses.flatMap((course) => course.items);
  const lectures = studied(all, "lecture");
  const tutorials = studied(all, "tutorial");

  return (
    <FlatList
      className="flex-1 bg-background"
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ ...readable, paddingHorizontal: 20, paddingTop: pad.paddingTop, paddingBottom: pad.paddingBottom + 24, gap: 12 }}
      data={courses}
      keyExtractor={(course) => course.id}
      renderItem={({ item }) => {
        const l = studied(item.items, "lecture");
        const t = studied(item.items, "tutorial");
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={item.name}
            onPress={() => router.push({ pathname: "/course/[id]", params: { id: item.id } })}
            className="rounded-card bg-card p-inset active:bg-secondary"
          >
            <Text className="text-[20px] font-semibold leading-[25px] text-foreground">{item.name}</Text>
            {item.code ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{item.code}</Text> : null}
            <View className="mt-item flex-row gap-inset">
              <StudiedBar label="Lectures" done={l.done} total={l.total} />
              <StudiedBar label="Tutorials" done={t.done} total={t.total} />
            </View>
          </Pressable>
        );
      }}
      ListHeaderComponent={
        <View>
          <ScreenTitle
            title="Uni"
            detail={data ? `${lectures.done}/${lectures.total} lectures · ${tutorials.done}/${tutorials.total} tutorials studied` : undefined}
          />
          {loading ? <RowsSkeleton /> : null}
          {failed ? <LoadFailed what="your courses" onRetry={() => void reload()} /> : null}
        </View>
      }
      ListEmptyComponent={data ? <EmptyNote>Your courses will show here with their lectures and tutorials.</EmptyNote> : undefined}
      ListFooterComponent={
        data ? (
          <Button variant="tinted" onPress={() => router.push({ pathname: "/add", params: { kind: "course" } })}>
            Add course
          </Button>
        ) : undefined
      }
    />
  );
}
