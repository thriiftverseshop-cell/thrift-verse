import { Typography } from "@/components/ui/Typography";
import { alpha, colors, radius } from "@/constants/tokens";
import { useSheetKeyboard } from "@/hooks/useSheetKeyboard";
import React, { useEffect } from "react";
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { Gesture, GestureDetector, GestureHandlerRootView } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Optional heading shown at the top of the sheet. */
  title?: string;
  /** Optional supporting line under the title. */
  subtitle?: string;
  /** Optional icon rendered in a tinted square beside the title. */
  icon?: React.ReactNode;
  /** Action on the right of the title row (e.g. "Reset"). */
  headerRight?: React.ReactNode;
  /** Replaces the title row entirely — a person's photo and name, a centred title. */
  header?: React.ReactNode;
  children: React.ReactNode;
  /** Pinned below the scrolling content (e.g. an apply button, a composer). */
  footer?: React.ReactNode;
  /**
   * Put `footer` at the end of the scrolling content instead of pinning it.
   * Forms use this, so the submit button scrolls with the fields rather than
   * riding the keyboard over them. Needs `scrollable`.
   */
  footerInScroll?: boolean;
  /** Cap the sheet height as a fraction of the screen (0–1). Default 0.9. */
  maxHeightRatio?: number;
  /**
   * A fixed resting height instead of hugging the content. The sheet grows to
   * full height while the keyboard is up, so a list keeps room above a composer.
   */
  height?: number;
  /** False when the children scroll themselves (a FlatList). Default true. */
  scrollable?: boolean;
  /** False to let children and footer run edge to edge. Default true. */
  padded?: boolean;
  /** "clear" leaves what's behind fully visible — a reel that keeps playing. Default "dim". */
  backdrop?: "dim" | "clear";
  /**
   * 0 closed → 1 open. Pass one when something outside the sheet has to move
   * with it; otherwise the sheet keeps its own.
   */
  progress?: SharedValue<number>;
  /**
   * Draw the sheet in place instead of in its own modal, and ignore touches —
   * a look at the sheet inside another overlay (the Home guide shows the
   * Create sheet this way, so it never waits on a second native modal).
   */
  preview?: boolean;
}

const OPEN = { duration: 300, easing: Easing.out(Easing.cubic) };
const CLOSE = { duration: 220, easing: Easing.in(Easing.quad) };
/** Let go below this and the sheet closes; above it, it settles back. */
const DISMISS_BELOW = 0.72;
const DISMISS_VELOCITY = 900;
/** Kept between the status bar and a sheet at full height. */
const TOP_GAP = 8;
/** Kept between the keyboard and whatever sits at the bottom of the sheet. */
const KEYBOARD_GAP = 10;
/** How long a caller gets to act on onClose before the sheet comes back. */
const REFUSED_AFTER = 250;

/**
 * The app's one bottom sheet. Anything that slides up from the bottom — a
 * menu, a filter, a form, a confirm, the reel comments — is built on this, so
 * they all move, dim, drag and meet the keyboard the same way.
 *
 * - Opens with the sheet sliding up while the backdrop fades in (the dim never
 *   slides with it).
 * - Closes on a backdrop tap, the Android back button, or dragging the header
 *   down — the sheet follows the finger and either settles or leaves.
 * - Keyboard-aware: content shrinks and the footer rides on the keyboard, on
 *   both platforms, so no sheet needs its own KeyboardAvoidingView.
 *
 * If a caller ignores `onClose` (a form mid-submit), the sheet slides back
 * rather than being stranded off screen.
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  subtitle,
  icon,
  headerRight,
  header,
  children,
  footer,
  footerInScroll = false,
  maxHeightRatio = 0.9,
  height,
  scrollable = true,
  padded = true,
  backdrop = "dim",
  progress: sharedProgress,
  preview = false,
}: BottomSheetProps) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboard = useSheetKeyboard(visible);
  const ownProgress = useSharedValue(0);
  const progress = sharedProgress ?? ownProgress;
  const measuredHeight = useSharedValue(0);
  const dragStart = useSharedValue(1);

  useEffect(() => {
    // Hidden means the modal is gone: reset, so nothing that follows `progress`
    // is left half-moved, and a pending "come back" is cancelled.
    progress.set(visible ? withTiming(1, OPEN) : 0);
  }, [progress, visible]);

  // Worklets copy what they close over to the UI thread, and the `Keyboard`
  // module can't be copied — a plain function is passed by reference.
  const dismissKeyboard = () => Keyboard.dismiss();
  const notifyClose = () => onClose();

  // Slide out, then tell the caller. If they keep the sheet visible anyway it
  // returns; if they hide it, the effect above cancels that.
  const close = () => {
    "worklet";
    progress.set(
      withTiming(0, CLOSE, (finished) => {
        if (!finished) return;
        runOnJS(notifyClose)();
        progress.set(withDelay(REFUSED_AFTER, withTiming(1, OPEN)));
      })
    );
  };

  const requestClose = () => {
    Keyboard.dismiss();
    close();
  };

  // The grabber and header are the handle; the content keeps its own scroll.
  const drag = Gesture.Pan()
    .activeOffsetY([-10, 10])
    .onStart(() => {
      dragStart.set(progress.get());
      runOnJS(dismissKeyboard)();
    })
    .onUpdate((event) => {
      const travel = height ?? (measuredHeight.get() || windowHeight);
      progress.set(Math.min(1, Math.max(0, dragStart.get() - event.translationY / travel)));
    })
    .onEnd((event) => {
      if (progress.get() < DISMISS_BELOW || event.velocityY > DISMISS_VELOCITY) close();
      else progress.set(withTiming(1, OPEN));
    });

  // Worklets get the shared values alone, never the objects they arrive on.
  const { overlap: keyboardOverlap, open: keyboardOpen, rootHeight } = keyboard;
  const topClearance = insets.top + TOP_GAP;
  const restingPad = Math.max(insets.bottom, padded ? 24 : 8);

  const sheetStyle = useAnimatedStyle(() => {
    // Never taller than the modal itself, which Android may have resized.
    const root = rootHeight.get() || windowHeight;
    const full = root - topClearance;
    const lift = keyboardOpen.get();
    const hidden = 1 - progress.get();

    if (height != null) {
      const rest = Math.min(height, full);
      const current = rest + (full - rest) * lift;
      return { height: current, transform: [{ translateY: hidden * current }] };
    }
    // Hugging its content: how far it has to travel is only known once laid out.
    const rest = Math.min(root * maxHeightRatio, full);
    const travel = measuredHeight.get() || windowHeight;
    return { maxHeight: rest + (full - rest) * lift, transform: [{ translateY: hidden * travel }] };
  });

  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.get() }));

  // Whatever the keyboard covers plus a breath, or the home indicator's room.
  const spacerStyle = useAnimatedStyle(() => ({
    height: Math.max(restingPad, keyboardOverlap.get() + KEYBOARD_GAP * keyboardOpen.get()),
  }));

  const gutter = padded ? styles.gutter : null;
  const scrollsFooter = footerInScroll && scrollable;

  const body = (
    <GestureHandlerRootView style={styles.root} onLayout={keyboard.onRootLayout}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={requestClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
      >
        {/* A preview sits in an overlay that does its own dimming. */}
        {backdrop === "dim" && !preview ? <Animated.View style={[styles.dim, backdropStyle]} /> : null}
      </Pressable>

      <Animated.View
        style={[styles.sheet, sheetStyle]}
        onLayout={(event) => measuredHeight.set(event.nativeEvent.layout.height)}
        accessibilityViewIsModal
      >
        <GestureDetector gesture={drag}>
          <View style={styles.handleArea}>
            <View style={styles.grabber} />
            {header ? (
              <View style={styles.header}>{header}</View>
            ) : title || icon ? (
              <View style={[styles.header, styles.titleRow]}>
                {icon ? <View style={styles.iconTile}>{icon}</View> : null}
                <View style={styles.titleText}>
                  {title ? (
                    <Typography variation="h3" className="text-ink" accessibilityRole="header">
                      {title}
                    </Typography>
                  ) : null}
                  {subtitle ? (
                    <Typography variation="body-sm" className="text-ink-faint">
                      {subtitle}
                    </Typography>
                  ) : null}
                </View>
                {headerRight}
              </View>
            ) : null}
          </View>
        </GestureDetector>

        {scrollable ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={[styles.scrollContent, gutter]}
          >
            {children}
            {/* The scroll content already carries the gutter. */}
            {scrollsFooter && footer ? <View style={padded && styles.footerInScroll}>{footer}</View> : null}
          </ScrollView>
        ) : (
          <View style={[height != null ? styles.fill : styles.shrink, gutter]}>{children}</View>
        )}

        {footer && !scrollsFooter ? <View style={[gutter, padded && styles.footer]}>{footer}</View> : null}

        <Animated.View style={spacerStyle} />
      </Animated.View>
    </GestureHandlerRootView>
  );

  if (preview) {
    return visible ? (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {body}
      </View>
    ) : null;
  }

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={requestClose}
    >
      {body}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  dim: { flex: 1, backgroundColor: alpha(colors.ink, 0.4) },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    overflow: "hidden",
  },
  // The whole strip is the drag target, not just the 40pt grabber.
  handleArea: { paddingTop: 12 },
  grabber: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.lineStrong,
    marginBottom: 16,
  },
  header: { paddingHorizontal: 20, paddingBottom: 16 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  titleText: { flex: 1 },
  iconTile: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: alpha(colors.ink, 0.06),
  },
  gutter: { paddingHorizontal: 20 },
  scrollContent: { paddingBottom: 8 },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  footer: { paddingTop: 12 },
  footerInScroll: { paddingTop: 20 },
});
