import XIcon from "@/components/icons/XIcon";
import { Image } from "expo-image";
import React, { useEffect, useRef, useState } from "react";
import {
  Dimensions,
  Modal,
  StatusBar,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Gesture,
  GestureDetector,
} from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import PagerView from "react-native-pager-view";
import Typography from "@/components/ui/Typography";
import { alpha, colors } from "@/constants/tokens";

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get("window");
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;

interface ImageViewerProps {
  visible: boolean;
  /** Fully-resolved image URIs. */
  images: string[];
  /** Index to open on. */
  initialIndex?: number;
  onClose: () => void;
}

/**
 * Full-screen, pinch-to-zoom image viewer with horizontal paging.
 *
 * Built on the app's existing stack (pager-view + gesture-handler +
 * reanimated + expo-image) so there is no extra dependency to maintain:
 * - swipe left/right to move between images (disabled while zoomed in)
 * - pinch to zoom, double-tap to toggle zoom, drag to pan when zoomed
 * - close via the X button or the hardware back button
 */
export function ImageViewer({
  visible,
  images,
  initialIndex = 0,
  onClose,
}: ImageViewerProps) {
  const insets = useSafeAreaInsets();
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  // When an image is zoomed in we disable horizontal paging so the pan
  // gesture controls the image instead of swiping to the next one.
  const [pagingEnabled, setPagingEnabled] = useState(true);

  // Keep the counter/pager in sync whenever the viewer is (re)opened.
  useEffect(() => {
    if (visible) {
      setActiveIndex(initialIndex);
      setPagingEnabled(true);
    }
  }, [visible, initialIndex]);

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
        <PagerView
          style={styles.pager}
          initialPage={initialIndex}
          scrollEnabled={pagingEnabled}
          onPageSelected={(e) => setActiveIndex(e.nativeEvent.position)}
        >
          {images.map((uri, index) => (
            <View key={`${index}-${uri}`} style={styles.page}>
              <ZoomableImage
                uri={uri}
                isActive={index === activeIndex}
                onZoomChange={setPagingEnabled}
              />
            </View>
          ))}
        </PagerView>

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

interface ZoomableImageProps {
  uri: string;
  isActive: boolean;
  onZoomChange: (zoomed: boolean) => void;
}

function ZoomableImage({ uri, isActive, onZoomChange }: ZoomableImageProps) {
  // Drives whether the single-finger pan gesture is enabled. While NOT zoomed
  // the pan must stay disabled so its horizontal drag doesn't steal the swipe
  // from PagerView (which is what lets you move between images).
  const [isZoomed, setIsZoomed] = useState(false);
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // Reset zoom when this page is swiped away so it reopens un-zoomed.
  const resetTransform = () => {
    scale.value = withTiming(1);
    savedScale.value = 1;
    translateX.value = withTiming(0);
    translateY.value = withTiming(0);
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
  };

  const prevActive = useRef(isActive);
  useEffect(() => {
    if (prevActive.current && !isActive) {
      resetTransform();
      setIsZoomed(false);
      onZoomChange(true);
    }
    prevActive.current = isActive;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive]);

  const setZoomed = (zoomed: boolean) => {
    // Enable the pan gesture only when zoomed; enable paging only when not.
    setIsZoomed(zoomed);
    onZoomChange(!zoomed);
  };

  const pinch = Gesture.Pinch()
    .onUpdate((e) => {
      const next = savedScale.value * e.scale;
      scale.value = Math.min(Math.max(next, 0.5), MAX_SCALE);
    })
    .onEnd(() => {
      if (scale.value < 1) {
        scale.value = withTiming(1);
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      }
      savedScale.value = Math.max(scale.value, 1);
      runOnJS(setZoomed)(savedScale.value > 1);
    });

  const pan = Gesture.Pan()
    .enabled(isZoomed)
    .onUpdate((e) => {
      if (scale.value > 1) {
        translateX.value = savedTranslateX.value + e.translationX;
        translateY.value = savedTranslateY.value + e.translationY;
      }
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .maxDuration(250)
    .onEnd(() => {
      if (scale.value > 1) {
        scale.value = withTiming(1);
        savedScale.value = 1;
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
        runOnJS(setZoomed)(false);
      } else {
        scale.value = withTiming(DOUBLE_TAP_SCALE);
        savedScale.value = DOUBLE_TAP_SCALE;
        runOnJS(setZoomed)(true);
      }
    });

  const composed = Gesture.Race(
    doubleTap,
    Gesture.Simultaneous(pinch, pan),
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={composed}>
      <Animated.View style={styles.imageWrapper}>
        <Animated.View style={[styles.imageWrapper, animatedStyle]}>
          <Image
            source={{ uri }}
            style={styles.image}
            contentFit="contain"
            transition={150}
          />
        </Animated.View>
      </Animated.View>
    </GestureDetector>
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
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  imageWrapper: {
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
