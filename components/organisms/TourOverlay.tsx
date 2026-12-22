import { CreateSheet } from "@/components/store-create/CreateSheet";
import { Typography } from "@/components/ui/Typography/Typography";
import { alpha, colors, radius, shadows, typeScale } from "@/constants/tokens";
import { useTour, useTourAnchor } from "@/contexts/TourContext";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, StyleSheet, View, useWindowDimensions } from "react-native";
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";

const BACKDROP = alpha(colors.ink, 0.72);
const SPOTLIGHT_PADDING = 6;
const CARD_GAP = 14;
/** Past any screen: the dimmed area is one big rect with the spotlight cut out. */
const FAR = 10000;

/** A rounded rectangle as an SVG sub-path, for an even-odd cut-out. */
function roundedRect(x: number, y: number, w: number, h: number, r: number): string {
  const rr = Math.min(r, w / 2, h / 2);
  return [
    `M${x + rr} ${y}`,
    `H${x + w - rr}`,
    `A${rr} ${rr} 0 0 1 ${x + w} ${y + rr}`,
    `V${y + h - rr}`,
    `A${rr} ${rr} 0 0 1 ${x + w - rr} ${y + h}`,
    `H${x + rr}`,
    `A${rr} ${rr} 0 0 1 ${x} ${y + h - rr}`,
    `V${y + rr}`,
    `A${rr} ${rr} 0 0 1 ${x + rr} ${y}`,
    "Z",
  ].join(" ");
}

/**
 * The Home guide (contexts/TourContext), in its own modal over everything.
 * A step's sheet (the profile "+" Create sheet) is drawn in here too, as a
 * look-only copy over the dim — a second native modal would have to wait for
 * this one, and that wait was the long pause before the sheet step.
 */
export function TourOverlay() {
  const { isActive, skipTour } = useTour();
  if (!isActive) return null;
  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={skipTour}>
      <TourSpotlight />
    </Modal>
  );
}

/** The closet profile's Create sheet as the guide shows it: nothing in it can be tapped. */
function GuideCreateSheet({ visible }: { visible: boolean }) {
  const optionsRef = useTourAnchor("create_options");
  const noop = () => {};
  return (
    <CreateSheet
      visible={visible}
      preview
      noun="item"
      onClose={noop}
      onListProduct={noop}
      onPostReel={noop}
      optionsRef={optionsRef}
    />
  );
}

/**
 * Dims the screen, cuts a rounded hole around the current anchor, and puts a
 * short card next to it — what it is, how far along, and Next / Back / Skip.
 * The card shows the step that is on screen (`shown`), which on the same
 * screen trails the current step until its anchor is measured.
 */
function TourSpotlight() {
  const { steps, currentStep, totalSteps, shown, nextStep, prevStep, skipTour } = useTour();
  const spotlightRect = shown?.rect ?? null;
  const stepIndex = shown?.index ?? 0;
  const step = shown ? steps[shown.index] : null;
  const { width: screenW, height: screenH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [cardHeight, setCardHeight] = useState(170);

  const opacity = useSharedValue(0);
  const translateY = useSharedValue(10);

  // A new step nudges the card in; a re-measure of the same step doesn't.
  const visible = !!shown;
  const shownIndex = shown?.index ?? -1;
  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 120, reduceMotion: ReduceMotion.System });
      translateY.value = 6;
      translateY.value = withSpring(0, { damping: 20, stiffness: 260, reduceMotion: ReduceMotion.System });
    } else {
      opacity.value = withTiming(0, { duration: 60, reduceMotion: ReduceMotion.System });
      translateY.value = 10;
    }
  }, [visible, shownIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  const cardStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  const sp = spotlightRect
    ? {
        x: spotlightRect.x - SPOTLIGHT_PADDING,
        y: spotlightRect.y - SPOTLIGHT_PADDING,
        w: spotlightRect.width + SPOTLIGHT_PADDING * 2,
        h: spotlightRect.height + SPOTLIGHT_PADDING * 2,
      }
    : null;
  const holeRadius = sp && step?.shape === "circle" ? Math.min(sp.w, sp.h) / 2 : radius.card + SPOTLIGHT_PADDING;

  const outer = `M${-FAR} ${-FAR}H${FAR}V${FAR}H${-FAR}Z`;
  const path = sp ? `${outer} ${roundedRect(sp.x, sp.y, sp.w, sp.h, holeRadius)}` : outer;

  let cardTop = 0;
  if (sp && step) {
    cardTop = step.tooltipPlacement === "above" ? sp.y - cardHeight - CARD_GAP : sp.y + sp.h + CARD_GAP;
    cardTop = Math.max(insets.top + 8, Math.min(cardTop, screenH - cardHeight - Math.max(insets.bottom, 16) - 8));
  }
  const isLast = stepIndex === totalSteps - 1;

  return (
    <>
      <Svg style={StyleSheet.absoluteFill} width={screenW} height={screenH + insets.bottom} pointerEvents="none">
        <Path d={path} fill={BACKDROP} fillRule="evenodd" />
      </Svg>

      {/* Over the dim, so it shows whole and bright the moment its step begins. */}
      <GuideCreateSheet visible={currentStep?.sheet === "create"} />

      {sp ? (
        <View
          pointerEvents="none"
          style={[styles.ring, { top: sp.y, left: sp.x, width: sp.w, height: sp.h, borderRadius: holeRadius }]}
        />
      ) : null}

      {sp && step ? (
        <Animated.View
          style={[styles.card, { top: cardTop }, cardStyle]}
          onLayout={(e) => setCardHeight(e.nativeEvent.layout.height)}
          accessibilityViewIsModal
        >
          <View style={styles.metaRow}>
            <View style={styles.dots}>
              {Array.from({ length: totalSteps }).map((_, i) => (
                <View key={i} style={[styles.dot, i === stepIndex ? styles.dotActive : i < stepIndex && styles.dotDone]} />
              ))}
            </View>
            <Typography variation="caption" style={styles.count}>
              {stepIndex + 1} of {totalSteps}
            </Typography>
          </View>

          <Typography variation="h2" style={styles.title}>
            {step.title}
          </Typography>
          <Typography variation="body-sm" style={styles.description}>
            {step.description}
          </Typography>

          <View style={styles.actions}>
            <Pressable
              onPress={stepIndex === 0 ? skipTour : prevStep}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel={stepIndex === 0 ? "Skip the guide" : "Back"}
            >
              <Typography variation="label" style={styles.secondary}>
                {stepIndex === 0 ? "Skip" : "Back"}
              </Typography>
            </Pressable>
            <Pressable onPress={nextStep} style={styles.next} accessibilityRole="button">
              <Typography style={styles.nextText}>{isLast ? "Got it" : "Next"}</Typography>
            </Pressable>
          </View>
        </Animated.View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  ring: {
    position: "absolute",
    borderWidth: 2,
    borderColor: colors.amber,
  },
  card: {
    position: "absolute",
    left: 16,
    right: 16,
    maxWidth: 480,
    alignSelf: "center",
    backgroundColor: colors.white,
    borderRadius: radius.card,
    padding: 20,
    boxShadow: shadows.L2,
  },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  dots: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: alpha(colors.ink, 0.18) },
  dotDone: { backgroundColor: alpha(colors.amber, 0.5) },
  dotActive: { width: 18, backgroundColor: colors.amber },
  count: { color: colors.inkFaint },
  title: { color: colors.ink, marginBottom: 6 },
  description: { color: colors.inkSoft, marginBottom: 18 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  secondary: { color: colors.inkSoft },
  next: {
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingVertical: 11,
    paddingHorizontal: 24,
  },
  nextText: {
    fontSize: typeScale.button.fontSize,
    lineHeight: typeScale.button.lineHeight,
    fontFamily: typeScale.button.fontFamily,
    color: colors.white,
  },
});
