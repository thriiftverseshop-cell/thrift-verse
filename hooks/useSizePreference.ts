import {
  type ClothingSize,
  isClothingSize,
  SIZE_PREFERENCE_STORAGE_KEY,
} from "@/lib/size-preference";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useState } from "react";

/**
 * The buyer's clothing size for "Picked for you", saved on this device.
 * Front-end only for now — there is no size column on profiles yet.
 */
export function useSizePreference() {
  const [size, setSizeState] = useState<ClothingSize | null>(null);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(SIZE_PREFERENCE_STORAGE_KEY)
      .then((stored) => {
        if (active && isClothingSize(stored)) setSizeState(stored);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const setSize = useCallback((next: ClothingSize | null) => {
    setSizeState(next);
    const write = next
      ? AsyncStorage.setItem(SIZE_PREFERENCE_STORAGE_KEY, next)
      : AsyncStorage.removeItem(SIZE_PREFERENCE_STORAGE_KEY);
    write.catch(() => {});
  }, []);

  return { size, setSize };
}
