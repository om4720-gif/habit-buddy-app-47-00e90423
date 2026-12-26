import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** The screen's own title on the page, with one quiet line of where things stand. */
export function ScreenTitle({ title, detail }: { title: string; detail?: string }) {
  return (
    <View className="pb-inset pt-inset">
      <Text className="text-[34px] font-bold leading-[41px] tracking-tight text-foreground">{title}</Text>
      {detail ? <Text className="mt-inline text-[15px] leading-[20px] text-muted-foreground">{detail}</Text> : null}
    </View>
  );
}

export function SectionTitle({ children }: { children: string }) {
  return <Text className="mb-item mt-group text-[22px] font-bold leading-[28px] text-foreground">{children}</Text>;
}

interface CheckRowProps {
  done: boolean;
  title: string;
  detail?: string | null;
  trailing?: ReactNode;
  /** What VoiceOver calls the check, such as "Mark Lecture 3 studied". */
  toggleLabel: string;
  onToggle: () => void;
  /** Opens the item; without it the whole row is the check. */
  onPress?: () => void;
  last?: boolean;
}

/** A notebook line: a check you can hit with a thumb, the thing, and what state it is in. */
export function CheckRow({ done, title, detail, trailing, toggleLabel, onToggle, onPress, last }: CheckRowProps) {
  const colors = useThemeColors();
  const toggle = () => {
    tick();
    onToggle();
  };
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={onPress ? title : toggleLabel}
        accessibilityState={onPress ? undefined : { checked: done }}
        onPress={onPress ?? toggle}
        className="min-h-[56px] flex-row items-center gap-stack rounded-control active:bg-secondary"
      >
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={toggleLabel}
          accessibilityState={{ checked: done }}
          onPress={toggle}
          className="min-h-[44px] min-w-[44px] items-center justify-center"
        >
          <SymbolView
            {...symbolProps(done ? "checkmark.circle.fill" : "circle", done ? {} : { android: "radio_button_unchecked" })}
            size={28}
            tintColor={done ? colors.primary : colors.mutedForeground}
          />
        </Pressable>
        <View className="flex-1 py-stack">
          <Text
            className={done ? "text-[17px] leading-[22px] text-muted-foreground line-through" : "text-[17px] leading-[22px] text-foreground"}
          >
            {title}
          </Text>
          {detail ? <Text className="text-[13px] leading-[18px] text-muted-foreground">{detail}</Text> : null}
        </View>
        {trailing}
      </Pressable>
      {last ? null : <View className="ml-[52px] h-hairline bg-border" />}
    </View>
  );
}

/** The shape of rows that are on their way. */
export function RowsSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <View accessibilityLabel="Loading" className="gap-inset py-stack">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row items-center gap-item">
          <View className="h-[28px] w-[28px] rounded-full bg-muted" />
          <View className="flex-1 gap-stack">
            <View className="h-[14px] w-3/4 rounded-full bg-muted" />
            <View className="h-[10px] w-1/3 rounded-full bg-muted" />
          </View>
        </View>
      ))}
    </View>
  );
}

export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <View className="gap-item py-inset">
      <Text className="text-[17px] leading-[22px] text-foreground">{`Couldn't load ${what}. Check your connection and try again.`}</Text>
      <Button variant="tinted" onPress={onRetry}>
        Retry
      </Button>
    </View>
  );
}

export function EmptyNote({ children }: { children: string }) {
  return <Text className="py-inset text-[15px] leading-[20px] text-muted-foreground">{children}</Text>;
}

/** A thin studied bar with its count, in the coral marker. */
export function StudiedBar({ label, done, total }: { label: string; done: number; total: number }) {
  const share = total === 0 ? 0 : done / total;
  return (
    <View className="flex-1 gap-inline" accessibilityLabel={`${label}: ${done} of ${total} studied`}>
      <View className="flex-row items-baseline justify-between">
        <Text className="text-[13px] leading-[18px] text-muted-foreground">{label}</Text>
        <Text className="text-[13px] font-semibold leading-[18px] text-foreground" style={{ fontVariant: ["tabular-nums"] }}>
          {`${done}/${total}`}
        </Text>
      </View>
      <View className="h-[6px] overflow-hidden rounded-full bg-muted">
        <View className="h-[6px] rounded-full bg-primary" style={{ width: `${Math.round(share * 100)}%` }} />
      </View>
    </View>
  );
}
