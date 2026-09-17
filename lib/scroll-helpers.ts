import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";

/** True when a ScrollView is within `threshold` px of its end — time to load the next page. */
export function isNearEnd(event: NativeSyntheticEvent<NativeScrollEvent>, threshold = 600): boolean {
  const { layoutMeasurement, contentOffset, contentSize } = event.nativeEvent;
  return layoutMeasurement.height + contentOffset.y >= contentSize.height - threshold;
}
