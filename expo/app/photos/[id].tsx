import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { FlatList, Modal, Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmptyNote, LoadFailed } from "@/components/ritual/parts";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { deleteCoursePhoto, listCoursePhotos, uploadCoursePhoto, type ListCoursePhotosOutput } from "@/lib/api.gen";
import { useColumns } from "@/lib/layout";
import { useLoad } from "@/lib/use-load";

type Photo = ListCoursePhotosOutput["photos"][number];
const mimeTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export default function CoursePhotosScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { columns, width } = useColumns(100, 8);
  const { data, failed, loading, reload, update } = useLoad(`photos-${id}`, () => listCoursePhotos({ courseId: id }));
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<Photo | null>(null);
  const photos = data?.photos ?? [];

  const add = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.6, base64: true });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    if (!asset.base64) {
      toast.show({ message: "Couldn't read that photo. Try another one." });
      return;
    }
    setBusy(true);
    try {
      const mimeType = mimeTypes.find((type) => type === asset.mimeType) ?? "image/jpeg";
      await uploadCoursePhoto({ courseId: id, imageBase64: asset.base64, mimeType });
      toast.show({ message: "Photo saved" });
      await reload();
    } catch {
      toast.show({ message: "Couldn't save that photo. Try again." });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (photo: Photo) => {
    setOpen(null);
    update((now) => ({ photos: now.photos.filter((p) => p.id !== photo.id) }));
    try {
      await deleteCoursePhoto({ photoId: photo.id });
      toast.show({ message: "Photo deleted" });
    } catch {
      toast.show({ message: "Couldn't delete that photo. Try again." });
      void reload();
    }
  };

  return (
    <View className="flex-1 bg-background">
      <FlatList
        key={columns}
        numColumns={columns}
        className="flex-1"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: insets.bottom + 24, gap: 8 }}
        columnWrapperStyle={columns > 1 ? { gap: 8 } : undefined}
        data={photos}
        keyExtractor={(photo) => photo.id}
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="imagebutton"
            accessibilityLabel={item.folderName ? `Photo in ${item.folderName}` : "Photo"}
            onPress={() => setOpen(item)}
            className="active:opacity-80"
          >
            <Image
              source={{ uri: item.signedUrl }}
              contentFit="cover"
              transition={200}
              style={{ width, height: width, borderRadius: 10 }}
            />
          </Pressable>
        )}
        ListHeaderComponent={
          <View className="mb-stack gap-item">
            <Button disabled={busy} onPress={() => void add()}>
              {busy ? "Saving photo…" : "Add photo from library"}
            </Button>
            {loading ? (
              <View accessibilityLabel="Loading" className="flex-row gap-stack">
                {[0, 1, 2].map((i) => (
                  <View key={i} className="rounded-control bg-muted" style={{ width, height: width }} />
                ))}
              </View>
            ) : null}
            {failed ? <LoadFailed what="the photos" onRetry={() => void reload()} /> : null}
          </View>
        }
        ListEmptyComponent={data ? <EmptyNote>Photos you take in class show here for this course.</EmptyNote> : undefined}
      />
      <Modal visible={open !== null} animationType="fade" onRequestClose={() => setOpen(null)}>
        <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom + 12 }}>
          {open ? <Image source={{ uri: open.signedUrl }} contentFit="contain" style={{ flex: 1 }} /> : null}
          {open?.folderName ? <Text className="py-stack text-center text-[13px] leading-[18px] text-muted-foreground">{open.folderName}</Text> : null}
          <View className="flex-row gap-item px-[20px] pt-stack">
            <Button variant="tinted" className="flex-1" onPress={() => (open ? void remove(open) : undefined)}>
              Delete
            </Button>
            <Button className="flex-1" onPress={() => setOpen(null)}>
              Done
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}
