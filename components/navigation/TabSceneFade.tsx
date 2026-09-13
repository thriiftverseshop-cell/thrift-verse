import React, { useEffect } from "react";
import { StyleSheet } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

interface FocusSource {
  isFocused: () => boolean;
  addListener: (type: "focus" | "blur", cb: () => void) => () => void;
  getParent: () => { isFocused: () => boolean } | undefined;
}

interface TabSceneFadeProps {
  navigation: FocusSource;
  enabled: boolean;
  children: React.ReactNode;
}

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
// Opacity only, and short: a tab switch happens dozens of times a session, so
// this should soften the cut, not be noticed. No slide — tabs are peers.
// ReduceMotion.Never on purpose: a fade is the reduced-motion-safe transition.
const FADE_IN = { duration: 160, easing: EASE_OUT, reduceMotion: ReduceMotion.Never };

/**
 * Wraps each tab scene so it fades in whenever its tab gains focus. The tab
 * pager itself switches instantly (animationEnabled: false), so the incoming
 * screen is already in place — only its opacity moves. A blurred scene is left
 * at 0 while off-screen, so the next focus starts from 0 with no one-frame flash.
 */
export function TabSceneFade({ navigation, enabled, children }: TabSceneFadeProps) {
  const opacity = useSharedValue(enabled ? 0 : 1);

  useEffect(() => {
    if (!enabled) {
      opacity.set(1);
      return;
    }
    if (navigation.isFocused()) {
      opacity.set(withTiming(1, FADE_IN));
    }
    const offFocus = navigation.addListener("focus", () => {
      opacity.set(withTiming(1, FADE_IN));
    });
    const offBlur = navigation.addListener("blur", () => {
      // 'blur' also fires when a stack screen is pushed over the whole tabs
      // navigator (product, notifications, modals). Only a tab-to-tab switch
      // should hide the scene — otherwise the screen behind a push or an iOS
      // swipe-back shows up blank. On a push the parent is already unfocused.
      if (navigation.getParent()?.isFocused() === false) return;
      opacity.set(0);
    });
    return () => {
      offFocus();
      offBlur();
    };
  }, [enabled, navigation, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return <Animated.View style={[styles.fill, style]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
