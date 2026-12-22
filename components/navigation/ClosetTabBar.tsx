import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import {
  LayoutChangeEvent,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from "react-native";
import Animated, {
  type CSSTransitionProperties,
  cubicBezier,
  Easing,
  FadeIn,
  FadeOut,
  LinearTransition,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, controlHeights, iconSizes, shadows, spacing, typeScale } from "@/constants/tokens";
import { tabTourKey } from "@/constants/tourSteps";
import { useTourAnchor } from "@/contexts/TourContext";

/**
 * Bottom tab bar for closet-type accounts (Home / Explore / Reels / Profile).
 * Matches the Flow 01 mock's `.tabnav`: a solid white pill bar with a hairline
 * border and floating shadow; idle tabs are light circles, the focused
 * tab is a dark pill with its icon + label.
 *
 * Motion: tabs reflow with a layout transition, and one absolutely positioned,
 * childless pill slides behind them (translateX + width — the only width
 * animation that doesn't re-lay-out siblings). Everything else is opacity.
 */

// Sized to the auth flow's on-device scale (mock × ~1.2, snapped to tokens):
// 54 tabs → a 72pt bar, the same height as the store StoreTabBar.
const TAB_SIZE = controlHeights.tabItem;
const ICON_SIZE = iconSizes.lg;
const PILL_PADDING_H = 22;
const PILL_GAP = 10;
const BAR_PADDING = 8;
const BAR_GAP = 6;
const BAR_BORDER = 1;
const BAR_INSET = spacing.md;

/** Outer floating-bar height, for screens to reserve bottom clearance. */
export const CLOSET_TAB_BAR_HEIGHT = TAB_SIZE + BAR_PADDING * 2 + BAR_BORDER * 2;

const MOVE_MS = 250;
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const TAB_REFLOW = LinearTransition.duration(MOVE_MS)
  .easing(EASE_IN_OUT)
  .reduceMotion(ReduceMotion.System);
const LABEL_IN = FadeIn.duration(180)
  .delay(70)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);
const LABEL_OUT = FadeOut.duration(120)
  .easing(EASE_OUT)
  .reduceMotion(ReduceMotion.System);

type TabIcon = (props: { focused: boolean; color: string; size?: number }) => React.ReactElement;

interface ClosetTabButtonProps {
  /** Route name — the Home guide spotlights some tabs by it. */
  routeName: string;
  isFocused: boolean;
  label: string;
  Icon: TabIcon;
  reducedMotion: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onFocusedLayout: (x: number, width: number) => void;
}

function ClosetTabButton({
  routeName,
  isFocused,
  label,
  Icon,
  reducedMotion,
  onPress,
  onLongPress,
  onFocusedLayout,
}: ClosetTabButtonProps) {
  const [pressed, setPressed] = useState(false);
  const anchorRef = useTourAnchor(tabTourKey(routeName));

  const handleLayout = (e: LayoutChangeEvent) => {
    if (!isFocused) return;
    const { x, width } = e.nativeEvent.layout;
    onFocusedLayout(x, width);
  };

  return (
    <Animated.View layout={reducedMotion ? undefined : TAB_REFLOW} onLayout={handleLayout}>
      <Pressable
        ref={anchorRef}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        hitSlop={4}
        pressRetentionOffset={16}
        accessibilityRole="tab"
        accessibilityState={{ selected: isFocused }}
        accessibilityLabel={label}
      >
        <Animated.View
          style={[
            styles.tab,
            isFocused ? styles.tabFocused : styles.tabIdle,
            PRESS_TRANSITION,
            !reducedMotion && pressed && styles.tabPressed,
          ]}
        >
          {/* Light idle circle — fades out as the dark pill slides in underneath. */}
          <Animated.View style={[styles.circle, OPACITY_TRANSITION, { opacity: isFocused ? 0 : 1 }]} />

          <View style={styles.iconSlot}>
            <Animated.View style={[styles.iconLayer, OPACITY_TRANSITION, { opacity: isFocused ? 0 : 1 }]}>
              <Icon focused={false} color={colors.inkSoft} size={ICON_SIZE} />
            </Animated.View>
            <Animated.View style={[styles.iconLayer, OPACITY_TRANSITION, { opacity: isFocused ? 1 : 0 }]}>
              <Icon focused color={colors.white} size={ICON_SIZE} />
            </Animated.View>
          </View>

          {isFocused && (
            <Animated.Text
              entering={reducedMotion ? undefined : LABEL_IN}
              exiting={reducedMotion ? undefined : LABEL_OUT}
              numberOfLines={1}
              style={styles.label}
            >
              {label}
            </Animated.Text>
          )}
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

interface RouteLike {
  key: string;
  name: string;
  params?: object;
}

interface ClosetTabBarProps {
  /**
   * Route names in left-to-right order (CLOSET_TABS in app/(tabs)/_layout.tsx).
   * The navigator's own route order is tuned for the store bar, so the closet
   * bar sorts by this instead.
   */
  order: readonly string[];
  /** Routes that render full-screen: the bar is hidden while one is focused. */
  hiddenOn?: readonly string[];
  state: { index: number; routes: RouteLike[] };
  descriptors: Record<string, { options: Record<string, any> }>;
  /** Expo Router's TopTabs hands a custom bar these, not a `navigation` object. */
  emitter: {
    emit: (event: {
      type: string;
      target: string;
      canPreventDefault?: boolean;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
}

export function ClosetTabBar({ order, hiddenOn, state, descriptors, emitter, navigateToTab }: ClosetTabBarProps) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();

  const pillX = useSharedValue(0);
  const pillWidth = useSharedValue(0);
  const pillPlaced = useRef(false);

  const pillStyle = useAnimatedStyle(() => ({
    opacity: pillWidth.get() > 0 ? 1 : 0,
    width: pillWidth.get(),
    transform: [{ translateX: pillX.get() }],
  }));

  const placePill = (x: number, width: number) => {
    // First measurement (mount, or fonts finishing loading) lands in place;
    // every later one is a tab change and slides.
    if (!pillPlaced.current || reducedMotion) {
      pillPlaced.current = true;
      pillX.set(x);
      pillWidth.set(width);
      return;
    }
    const timing = { duration: MOVE_MS, easing: EASE_IN_OUT, reduceMotion: ReduceMotion.System };
    pillX.set(withTiming(x, timing));
    pillWidth.set(withTiming(width, timing));
  };

  const visibleItems = state.routes
    .map((route, stateIndex) => ({ route, stateIndex }))
    .filter(({ route }) => order.includes(route.name))
    .sort((a, b) => {
      const ai = order.indexOf(a.route.name);
      const bi = order.indexOf(b.route.name);
      return (ai === -1 ? order.length : ai) - (bi === -1 ? order.length : bi);
    });

  // The focused route can be one the bar doesn't show — e.g. a payment flow
  // lands a closet account on /(tabs)/orders. No button is focused then, so
  // nothing would move the pill: hide it, and let the next visible focus snap
  // it into place (that tab's label mounts, so its onLayout fires again).
  const hasVisibleFocus = visibleItems.some((item) => item.stateIndex === state.index);
  useEffect(() => {
    if (hasVisibleFocus) return;
    pillPlaced.current = false;
    pillWidth.set(0);
  }, [hasVisibleFocus, pillWidth]);

  if (hiddenOn?.includes(state.routes[state.index]?.name)) return null;

  return (
    <View style={[styles.floatWrap, { bottom: Math.max(insets.bottom, BAR_INSET) }]}>
      <View style={styles.bar}>
        <View style={styles.row}>
          <Animated.View style={[styles.pill, pillStyle]} />
          {visibleItems.map(({ route, stateIndex }) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === stateIndex;

            const onPress = () => {
              if (Platform.OS === "ios") {
                Haptics.selectionAsync();
              }
              const event = emitter.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!isFocused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            };

            return (
              <ClosetTabButton
                key={route.key}
                routeName={route.name}
                isFocused={isFocused}
                label={options.title ?? route.name}
                Icon={options.tabBarIcon}
                reducedMotion={reducedMotion}
                onPress={onPress}
                onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
                onFocusedLayout={placePill}
              />
            );
          })}
        </View>
      </View>
    </View>
  );
}

// CSS-transition easing must be Reanimated's cubicBezier() object — a
// "cubic-bezier(...)" string throws; only keyword strings like "ease-out" parse.
const CSS_EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);

const OPACITY_TRANSITION: CSSTransitionProperties = {
  transitionProperty: "opacity",
  transitionDuration: 200,
  transitionTimingFunction: CSS_EASE_OUT,
};
const PRESS_TRANSITION: CSSTransitionProperties = {
  transitionProperty: "transform",
  transitionDuration: 120,
  transitionTimingFunction: CSS_EASE_OUT,
};

const styles = StyleSheet.create({
  floatWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    paddingHorizontal: BAR_INSET,
    alignItems: "center",
    zIndex: 50,
    pointerEvents: "box-none",
  },
  // Mock `.tabnav`: white, 1px --line border, pill radius, --shadow-float.
  bar: {
    width: "100%",
    maxWidth: 480,
    padding: BAR_PADDING,
    backgroundColor: colors.white,
    borderWidth: BAR_BORDER,
    borderColor: colors.line,
    borderRadius: CLOSET_TAB_BAR_HEIGHT / 2,
    boxShadow: shadows.L2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: BAR_GAP,
  },
  pill: {
    position: "absolute",
    left: 0,
    top: 0,
    height: TAB_SIZE,
    borderRadius: TAB_SIZE / 2,
    backgroundColor: colors.ink,
    pointerEvents: "none",
  },
  tab: {
    height: TAB_SIZE,
    borderRadius: TAB_SIZE / 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ scale: 1 }],
  },
  // Mock `.circ`: exactly 42 x 42, icon centered.
  tabIdle: {
    width: TAB_SIZE,
  },
  // Mock `.pill`: 0 16px padding, 8px between icon and label.
  tabFocused: {
    paddingHorizontal: PILL_PADDING_H,
    gap: PILL_GAP,
  },
  tabPressed: {
    transform: [{ scale: 0.97 }],
  },
  // Mock `.circ` background: --canvas, a very light warm grey on the white bar.
  circle: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: TAB_SIZE / 2,
    backgroundColor: colors.canvas,
    pointerEvents: "none",
  },
  iconSlot: {
    width: ICON_SIZE,
    height: ICON_SIZE,
  },
  iconLayer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  // Mock `.pill` weight 600, white; size bumped to 14px (mock: 12).
  // button-lg = 16/24 bold — the auth flow's primary button label.
  label: {
    fontSize: typeScale["button-lg"].fontSize,
    lineHeight: typeScale["button-lg"].lineHeight,
    fontFamily: typeScale["button-lg"].fontFamily,
    color: colors.white,
    includeFontPadding: false,
  },
});
