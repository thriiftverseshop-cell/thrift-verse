import { SaveHeart } from "@/components/_atomic/atoms";
import { CircleIconButton, OverflowMenu } from "@/components/_atomic/molecules";
import { ImageViewer } from "@/components/ui/ImageViewer/ImageViewer";
import { alpha, colors, radius, spacing } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import { Image } from "expo-image";
import React, { useRef, useState } from "react";
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import type { ProductGalleryProps } from "./ProductGallery.types";

const BUTTON = 44;

/**
 * Flow 03 A gallery: rounded, swipeable photos with dots inside the image and
 * floating back / share / heart — or, on your own listing, share and a
 * three-dot menu. Tapping a photo opens the full-screen viewer.
 */
export function ProductGallery({ images, onBack, onShare, saved, onToggleSave, menuItems }: ProductGalleryProps) {
  const { width: screenWidth } = useWindowDimensions();
  const width = screenWidth - spacing.md * 2;
  const height = Math.round(width * 1.06);
  const [index, setIndex] = useState(0);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  // One mark per gallery: did they look past the cover, not how many times.
  const swiped = useRef(false);

  return (
    <View style={[styles.frame, { width, height }]}>
      <FlatList
        data={images}
        keyExtractor={(uri, i) => `${i}-${uri}`}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={(e) => {
          const next = Math.round(e.nativeEvent.contentOffset.x / width);
          if (next !== index && !swiped.current) {
            swiped.current = true;
            track(Events.PRODUCT_IMAGE_SWIPED);
          }
          setIndex(next);
        }}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => (
          <Pressable
            onPress={() => setViewerIndex(i)}
            accessibilityRole="imagebutton"
            accessibilityLabel={`Photo ${i + 1} of ${images.length}, open full screen`}
          >
            <Image source={{ uri: item }} style={{ width, height }} contentFit="cover" transition={150} />
          </Pressable>
        )}
      />

      <View style={[styles.button, styles.left]}>
        <CircleIconButton icon="chevron-left" variant="overlay" size={BUTTON} onPress={onBack} accessibilityLabel="Go back" />
      </View>
      <View style={[styles.button, styles.right]}>
        <CircleIconButton icon="share" variant="overlay" size={BUTTON} onPress={onShare} accessibilityLabel="Share" />
        {onToggleSave ? <SaveHeart saved={!!saved} onPress={onToggleSave} size={BUTTON} /> : null}
        {menuItems?.length ? <OverflowMenu items={menuItems} variant="overlay" size={BUTTON} accessibilityLabel="Listing options" /> : null}
      </View>

      {images.length > 1 ? (
        <View style={styles.dots} pointerEvents="none">
          {images.map((uri, i) => (
            <View key={`${i}-${uri}`} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      ) : null}

      <ImageViewer
        visible={viewerIndex !== null}
        images={images}
        initialIndex={viewerIndex ?? 0}
        onClose={() => setViewerIndex(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignSelf: "center",
    marginTop: spacing.sm,
    borderRadius: radius.gallery,
    overflow: "hidden",
    backgroundColor: colors.canvasSunk,
  },
  button: { position: "absolute", top: 14, flexDirection: "row", gap: 10 },
  left: { left: 14 },
  right: { right: 14 },
  dots: { position: "absolute", left: 0, right: 0, bottom: 12, flexDirection: "row", justifyContent: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: alpha(colors.white, 0.5) },
  dotOn: { width: 16, backgroundColor: colors.white },
});
