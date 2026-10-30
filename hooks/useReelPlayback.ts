// From expo-router, not @react-navigation/native: since SDK 56 expo-router
// refuses to bundle alongside a direct react-navigation import.
import { useIsFocused } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type ListViewToken } from "react-native";

/**
 * Decides which reel is allowed to play, and when nothing is.
 *
 * A reel plays only when all four hold: this screen is focused, the app is in
 * the foreground, the reel is the one on screen, and no sheet is open over it.
 * The tab screens stay mounted (material-top-tabs with lazy), so without the
 * focus check a reel keeps talking from the Home tab.
 */
export function useReelPlayback(sheetOpen: boolean = false) {
  const isFocused = useIsFocused();
  const [activeIndex, setActiveIndex] = useState(0);
  const [appActive, setAppActive] = useState(AppState.currentState === "active");
  const viewedIndex = useRef(0);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (state) => {
      setAppActive(state === "active");
    });
    return () => subscription.remove();
  }, []);

  /** Pass to FlatList: whichever cell covers most of the screen wins. */
  const onViewableItemsChanged = useCallback(
    ({ viewableItems }: { viewableItems: ListViewToken[] }) => {
      const first = viewableItems[0];
      if (first?.index != null && first.index !== viewedIndex.current) {
        viewedIndex.current = first.index;
        setActiveIndex(first.index);
      }
    },
    []
  );

  const canPlay = isFocused && appActive && !sheetOpen;

  /**
   * Should the reel at `index` hold a player at all? Only the active reel and
   * its immediate neighbours do: one player per mounted cell would exhaust
   * Android's hardware video decoders within a few swipes.
   */
  const shouldMount = useCallback((index: number) => Math.abs(index - activeIndex) <= 1, [activeIndex]);

  return {
    activeIndex,
    setActiveIndex,
    onViewableItemsChanged,
    canPlay,
    shouldMount,
    isFocused,
  };
}

/** 60% on screen is one reel filling the viewport, not two half-visible ones. */
export const REEL_VIEWABILITY = { itemVisiblePercentThreshold: 60 } as const;
