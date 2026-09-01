import XIcon from "@/components/icons/XIcon";
import Typography from "@/components/ui/Typography";
import { Image } from "expo-image";
import React, { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { alpha, colors } from "@/constants/tokens";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");

interface ImageViewerProps {
  visible: boolean;
  /** Fully-resolved image URIs. */
  images: string[];
  /** Index to open on. */
  initialIndex?: number;
  onClose: () => void;
}

/**
 * Web fallback for the full-screen image viewer.
 *
 * `react-native-pager-view` and the gesture/reanimated zoom stack are
 * native-only and break the web bundle, so on web we use a horizontal paged
 * `ScrollView` with plain (non-zoomable) images instead. This keeps the same
 * public API as the native `ImageViewer`.
 */
export function ImageViewer({
  visible,
  images,
  initialIndex = 0,
  onClose,
}: ImageViewerProps) {
  const insets = useSafeAreaInsets();
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const scrollRef = useRef<ScrollView>(null);

  // Keep the counter/scroll position in sync whenever the viewer (re)opens.
  useEffect(() => {
    if (visible) {
      setActiveIndex(initialIndex);
      // Defer so the ScrollView has laid out before we jump to the page.
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({
          x: initialIndex * SCREEN_WIDTH,
          animated: false,
        });
      });
    }
  }, [visible, initialIndex]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
    if (index !== activeIndex) setActiveIndex(index);
  };

  if (!images.length) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <StatusBar barStyle="light-content" backgroundColor={colors.ink} translucent />
      <View style={styles.container}>
        <ScrollView
          ref={scrollRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          style={styles.pager}
        >
          {images.map((uri, index) => (
            <View key={`${index}-${uri}`} style={styles.page}>
              <Image
                source={{ uri }}
                style={styles.image}
                contentFit="contain"
                transition={150}
              />
            </View>
          ))}
        </ScrollView>

        {/* Top bar: image counter + close button */}
        <View
          style={[styles.topBar, { paddingTop: Math.max(insets.top, 8) }]}
          pointerEvents="box-none"
        >
          {images.length > 1 ? (
            <View style={styles.counterPill}>
              <Typography variation="label" style={styles.counterText}>
                {activeIndex + 1} / {images.length}
              </Typography>
            </View>
          ) : (
            <View />
          )}

          <TouchableOpacity
            onPress={onClose}
            activeOpacity={0.8}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            accessibilityLabel="Close image viewer"
            style={styles.closeButton}
          >
            <XIcon width={20} height={20} color={colors.ink} />
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.ink,
  },
  pager: {
    flex: 1,
  },
  page: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    alignItems: "center",
    justifyContent: "center",
  },
  image: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  counterPill: {
    backgroundColor: alpha(colors.ink, 0.45),
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  counterText: {
    color: colors.white,
    fontSize: 14,
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
});

export default ImageViewer;
