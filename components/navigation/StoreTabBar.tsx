import * as Haptics from "expo-haptics";
import React, { useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, Platform, Pressable, StyleSheet, View } from "react-native";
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
import { alpha, colors, controlHeights, iconSizes, shadows, spacing, typeScale } from "@/constants/tokens";
import { tabTourKey } from "@/constants/tourSteps";
import { useTourAnchor } from "@/contexts/TourContext";

/**
 * Bottom tab bar for store accounts in Seller view (lib/tab-routes). Flow 02's
 * `.tabnav`, in the same language as the closet bar: a floating white pill,
 * idle tabs as light circles, and one dark pill — icon plus label — sliding to
 * the tab you're on. Only the focused tab is named, which is what keeps five
 * slots legible on a 375pt screen.
 *
 * The centre is the amber "+": it names no route, it opens the Create sheet
 * (list a product or post a reel), and it is the one raised element in the bar.
 *
 * The 54pt row keeps the bar at 72: every screen reserves its clearance from
 * STORE_TAB_BAR_HEIGHT, so that number must not move.
 *
 * Full-screen routes (Earnings) hide it.
 */

/** Row height — unchanged, so the bar stays 72 and screen clearances hold. */
const ROW_HEIGHT = controlHeights.tabItem;
/**
 * Idle circle and focused pill height. Smaller than the closet bar's 54: five
 * slots plus a named pill have to fit a 375pt screen, and 44 is still a full
 * touch target. The icon keeps the mock's 45% of it (19 on 42).
 */
const TAB_SIZE = 44;
/** Create fills the row height, so it reads as the raised action (mock 46/42). */
const ACTION_SIZE = ROW_HEIGHT;
const ICON_SIZE = iconSizes.md;
const ACTION_ICON_SIZE = iconSizes.lg;
/** Mock `.pill`: 14pt of padding, 7 between the icon and the label. */
const PILL_PADDING_H = 14;
const PILL_GAP = 7;
const BAR_PADDING = 8;
const BAR_GAP = 4;
const BAR_BORDER = 1;
const BAR_INSET = spacing.md;
/** The sliding pill's top inside the row — the tabs sit centred in it. */
const PILL_TOP = (ROW_HEIGHT - TAB_SIZE) / 2;

/** Outer floating-bar height (72, like the closet bar). */
export const STORE_TAB_BAR_HEIGHT = ROW_HEIGHT + BAR_PADDING * 2 + BAR_BORDER * 2;

/** The route drawn as the raised centre action rather than a labelled tab. */
const ACTION_ROUTE = "product";

const MOVE_MS = 250;
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

const TAB_REFLOW = LinearTransition.duration(MOVE_MS).easing(EASE_IN_OUT).reduceMotion(ReduceMotion.System);
const LABEL_IN = FadeIn.duration(180).delay(70).easing(EASE_OUT).reduceMotion(ReduceMotion.System);
const LABEL_OUT = FadeOut.duration(120).easing(EASE_OUT).reduceMotion(ReduceMotion.System);

/** Bottom padding a Seller-view tab screen needs so its content clears the floating bar. */
export function useStoreTabBarClearance(extra = 24): number {
  const insets = useSafeAreaInsets();
  return STORE_TAB_BAR_HEIGHT + Math.max(insets.bottom, BAR_INSET) + extra;
}

type TabIcon = (props: { focused: boolean; color: string; size?: number }) => React.ReactElement;

interface StoreTabButtonProps {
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

function StoreTabButton({
  routeName,
  isFocused,
  label,
  Icon,
  reducedMotion,
  onPress,
  onLongPress,
  onFocusedLayout,
}: StoreTabButtonProps) {
  const [pressed, setPressed] = useState(false);
  const anchorRef = useTourAnchor(tabTourKey(routeName));

  const handleLayout = (event: LayoutChangeEvent) => {
    if (!isFocused) return;
    const { x, width } = event.nativeEvent.layout;
    onFocusedLayout(x, width);
  };

  return (
    <Animated.View
      layout={reducedMotion ? undefined : TAB_REFLOW}
      onLayout={handleLayout}
      // Only the named tab gives ground: on a narrow phone its label truncates
      // rather than pushing a neighbour out of the bar.
      style={isFocused && styles.tabWrapFlexible}
    >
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

interface StoreActionButtonProps {
  routeName: string;
  isFocused: boolean;
  label: string;
  Icon: TabIcon;
  reducedMotion: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

function StoreActionButton({ routeName, isFocused, label, Icon, reducedMotion, onPress, onLongPress }: StoreActionButtonProps) {
  const [pressed, setPressed] = useState(false);
  const anchorRef = useTourAnchor(tabTourKey(routeName));

  return (
    <Animated.View layout={reducedMotion ? undefined : TAB_REFLOW}>
      <Pressable
        ref={anchorRef}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        hitSlop={4}
        pressRetentionOffset={16}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Animated.View
          style={[
            styles.action,
            isFocused && styles.actionFocused,
            ACTION_TRANSITION,
            !reducedMotion && pressed && styles.tabPressed,
          ]}
        >
          <Icon focused={isFocused} color={colors.white} size={ACTION_ICON_SIZE} />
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

interface StoreTabBarProps {
  /** Route names left to right (lib/tab-routes); the navigator's own order is shared with the closet bar. */
  order: readonly string[];
  /** Routes that open full-screen: the bar steps aside while one is focused. */
  hiddenOn?: readonly string[];
  /** Tapping "+" opens the Create sheet instead of going to the listing form. */
  onActionPress?: () => void;
  state: { index: number; routes: RouteLike[] };
  descriptors: Record<string, { options: Record<string, any> }>;
  /** Expo Router's TopTabs hands a custom bar these, not a `navigation` object. */
  emitter: {
    emit: (event: { type: string; target: string; canPreventDefault?: boolean }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
}

export function StoreTabBar({ order, hiddenOn, onActionPress, state, descriptors, emitter, navigateToTab }: StoreTabBarProps) {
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

  const items = state.routes
    .map((route, stateIndex) => ({ route, stateIndex }))
    .filter(({ route }) => order.includes(route.name))
    .sort((a, b) => {
      const ai = order.indexOf(a.route.name);
      const bi = order.indexOf(b.route.name);
      return (ai === -1 ? order.length : ai) - (bi === -1 ? order.length : bi);
    });
  const focused = state.routes[state.index];

  // The dark pill marks a named tab. Create carries its own amber fill, and
  // the focused route can be one the bar doesn't show at all — neither moves
  // it, so hide it and let the next visible focus snap it back into place.
  const hasPillTarget =
    focused?.name !== ACTION_ROUTE && items.some((item) => item.stateIndex === state.index);
  useEffect(() => {
    if (hasPillTarget) return;
    pillPlaced.current = false;
    pillWidth.set(0);
  }, [hasPillTarget, pillWidth]);

  // After every hook: a full-screen route (Earnings) has its own back button.
  if (focused && hiddenOn?.includes(focused.name)) return null;

  return (
    <View style={[styles.floatWrap, { bottom: Math.max(insets.bottom, BAR_INSET) }]}>
      <View style={styles.bar}>
        <View style={styles.row}>
          <Animated.View style={[styles.pill, pillStyle]} />
          {items.map(({ route, stateIndex }) => {
            const { options } = descriptors[route.key];
            const isFocused = state.index === stateIndex;
            const label = options.title ?? route.name;

            const onPress = () => {
              if (Platform.OS === "ios") Haptics.selectionAsync();
              const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!isFocused && !event.defaultPrevented) {
                navigateToTab(route.key);
              }
            };
            const onLongPress = () => emitter.emit({ type: "tabLongPress", target: route.key });

            return route.name === ACTION_ROUTE ? (
              <StoreActionButton
                key={route.key}
                routeName={route.name}
                isFocused={isFocused}
                label={options.tabBarAccessibilityLabel ?? label}
                Icon={options.tabBarIcon}
                reducedMotion={reducedMotion}
                onPress={onActionPress ?? onPress}
                onLongPress={onLongPress}
              />
            ) : (
              <StoreTabButton
                key={route.key}
                routeName={route.name}
                isFocused={isFocused}
                label={label}
                Icon={options.tabBarIcon}
                reducedMotion={reducedMotion}
                onPress={onPress}
                onLongPress={onLongPress}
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
const ACTION_TRANSITION: CSSTransitionProperties = {
  transitionProperty: ["backgroundColor", "transform"],
  transitionDuration: 200,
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
    borderRadius: STORE_TAB_BAR_HEIGHT / 2,
    boxShadow: shadows.L2,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: ROW_HEIGHT,
    gap: BAR_GAP,
  },
  pill: {
    position: "absolute",
    left: 0,
    top: PILL_TOP,
    height: TAB_SIZE,
    borderRadius: TAB_SIZE / 2,
    backgroundColor: colors.ink,
    pointerEvents: "none",
  },
  tabWrapFlexible: { flexShrink: 1, minWidth: TAB_SIZE },
  tab: {
    height: TAB_SIZE,
    borderRadius: TAB_SIZE / 2,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ scale: 1 }],
  },
  // Mock `.circ`: a plain circle with the icon centred.
  tabIdle: { width: TAB_SIZE },
  // Mock `.pill`: icon and label side by side inside the dark capsule.
  tabFocused: { paddingHorizontal: PILL_PADDING_H, gap: PILL_GAP },
  tabPressed: {
    transform: [{ scale: 0.94 }],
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
  // Mock `.pill` label: 11.5/600 white → button (15/20 bold) on device.
  label: {
    fontSize: typeScale.button.fontSize,
    lineHeight: typeScale.button.lineHeight,
    fontFamily: typeScale.button.fontFamily,
    color: colors.white,
    includeFontPadding: false,
    flexShrink: 1,
  },
  // Mock `.plus`: amber disc, white glyph, and its own amber glow.
  action: {
    width: ACTION_SIZE,
    height: ACTION_SIZE,
    borderRadius: ACTION_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.amber,
    boxShadow: `0 4px 12px ${alpha(colors.amber, 0.4)}`,
    transform: [{ scale: 1 }],
  },
  // The listing form is the one screen the "+" can land you on.
  actionFocused: { backgroundColor: colors.ink },
});
