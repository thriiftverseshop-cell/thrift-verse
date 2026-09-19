import { useCallback, useEffect, useRef } from "react";
import {
  Dimensions,
  Keyboard,
  Platform,
  type KeyboardEvent,
  type LayoutChangeEvent,
} from "react-native";
import { Easing, useSharedValue, withTiming } from "react-native-reanimated";

/** Close to the curve iOS moves its keyboard on, so the composer rides with it. */
const KEYBOARD_EASING = Easing.bezier(0.38, 0.7, 0.125, 1);
/** Android reports the keyboard after it has moved; catch up quickly. */
const ANDROID_DURATION = 160;

/**
 * Keyboard tracking for a sheet inside a full-screen `Modal`.
 *
 * `overlap` is how many px of the modal the keyboard covers, animated in step
 * with the keyboard; `open` runs 0 → 1 with it. Pass `onRootLayout` to the
 * modal's root view.
 *
 * The overlap is measured against the root's height rather than taken from
 * the event's `height`: if Android resizes the dialog window for the keyboard
 * the root shrinks and the overlap falls to zero by itself, so the composer is
 * never pushed up twice (the same sum KeyboardAvoidingView does).
 */
export function useSheetKeyboard(enabled: boolean) {
  const overlap = useSharedValue(0);
  const open = useSharedValue(0);
  const rootHeight = useSharedValue(0);
  // Screen y of the keyboard's top edge; null while it is hidden.
  const keyboardTop = useRef<number | null>(null);
  const measuredRoot = useRef(0);

  const apply = useCallback(
    (duration: number) => {
      const top = keyboardTop.current;
      const covered = top == null || measuredRoot.current === 0 ? 0 : Math.max(0, measuredRoot.current - top);
      const timing = { duration, easing: KEYBOARD_EASING };
      overlap.set(withTiming(covered, timing));
      open.set(withTiming(top == null ? 0 : 1, timing));
    },
    [open, overlap]
  );

  useEffect(() => {
    if (!enabled) return;

    const onFrame = (event: KeyboardEvent) => {
      const top = event.endCoordinates.screenY;
      // iOS also sends a frame change on the way out, parked at the bottom of
      // the screen — that is the keyboard leaving, not a zero-height keyboard.
      const leaving = Platform.OS === "ios" && top >= Dimensions.get("window").height;
      keyboardTop.current = leaving ? null : top;
      apply(event.duration > 0 ? event.duration : ANDROID_DURATION);
    };
    const onHide = (event: KeyboardEvent) => {
      keyboardTop.current = null;
      apply(event?.duration > 0 ? event.duration : ANDROID_DURATION);
    };

    // iOS announces the frame before it moves, so the sheet can move with it.
    const subscriptions =
      Platform.OS === "ios"
        ? [
            Keyboard.addListener("keyboardWillChangeFrame", onFrame),
            Keyboard.addListener("keyboardWillHide", onHide),
          ]
        : [
            Keyboard.addListener("keyboardDidShow", onFrame),
            Keyboard.addListener("keyboardDidHide", onHide),
          ];

    return () => {
      subscriptions.forEach((subscription) => subscription.remove());
      keyboardTop.current = null;
      overlap.set(0);
      open.set(0);
    };
  }, [apply, enabled, open, overlap]);

  const onRootLayout = useCallback(
    (event: LayoutChangeEvent) => {
      measuredRoot.current = event.nativeEvent.layout.height;
      rootHeight.set(measuredRoot.current);
      if (keyboardTop.current != null) apply(0);
    },
    [apply, rootHeight]
  );

  return { overlap, open, rootHeight, onRootLayout };
}
