import { useAuth } from "@/contexts/AuthContext";
import { updateShoppingPreferences } from "@/lib/database-helpers";
import { isClothingSize, SIZE_PREFERENCE_STORAGE_KEY } from "@/lib/size-preference";
import {
  NO_PICKS,
  parsePreferences,
  SHOPPING_PREFERENCES_STORAGE_KEY,
  type ShoppingPicks,
  type ShoppingPreferences,
} from "@/lib/shopping-preferences";
import { setProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useSyncExternalStore } from "react";

/** The device copy, or the size picked on Home before picks existed. */
async function readDevicePreferences(): Promise<ShoppingPreferences | null> {
  const stored = await AsyncStorage.getItem(SHOPPING_PREFERENCES_STORAGE_KEY);
  if (stored) return parsePreferences(JSON.parse(stored));
  const legacySize = await AsyncStorage.getItem(SIZE_PREFERENCE_STORAGE_KEY);
  return isClothingSize(legacySize) ? { ...NO_PICKS, clothingSize: legacySize } : null;
}

/**
 * The device copy, shared by every screen using the hook — so picks saved on
 * the picker show on Home at once, even with no account to carry them.
 * `undefined` until AsyncStorage has been read.
 */
let deviceCopy: ShoppingPreferences | null | undefined;
let reading = false;
const listeners = new Set<() => void>();

function setDeviceCopy(next: ShoppingPreferences | null) {
  deviceCopy = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (deviceCopy === undefined && !reading) {
    reading = true;
    readDevicePreferences()
      .catch(() => null)
      .then((stored) => {
        // A save that landed while reading wins over what was on disk.
        if (deviceCopy === undefined) setDeviceCopy(stored);
      });
  }
  return () => {
    listeners.delete(listener);
  };
}

const getDeviceCopy = () => deviceCopy;

/**
 * The buyer's picks for "Picked for you". Signed in, they live on the profile
 * (so they follow the account to a new phone); guests keep them on the device.
 * A device copy is kept either way, so Home has picks before the profile loads
 * and a guest's picks carry over when they sign in.
 */
export function useShoppingPreferences() {
  const dispatch = useAppDispatch();
  const { user, isGuest } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const device = useSyncExternalStore(subscribe, getDeviceCopy);

  // The column only comes back once migration 051 is applied; until then
  // picks stay on the device and nobody is asked.
  const ownProfile = !isGuest && user && profile?.id === user.id ? profile : null;
  const onAccount = !!ownProfile && "shopping_preferences" in ownProfile;
  const saved = onAccount && ownProfile.shopping_preferences ? parsePreferences(ownProfile.shopping_preferences) : null;
  const preferences = saved ?? device ?? NO_PICKS;

  const save = useCallback(
    async (picks: ShoppingPicks): Promise<boolean> => {
      const next: ShoppingPreferences = { ...picks, answeredAt: new Date().toISOString() };
      setDeviceCopy(next);
      AsyncStorage.setItem(SHOPPING_PREFERENCES_STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      if (!onAccount || !ownProfile) return true;

      const result = await updateShoppingPreferences(ownProfile.id, next);
      if (!result.success) return false;
      dispatch(setProfile({ ...ownProfile, shopping_preferences: { ...next } }));
      return true;
    },
    [onAccount, ownProfile, dispatch],
  );

  return {
    preferences,
    /** False until the device copy has been read — don't draw the empty state before then. */
    ready: device !== undefined,
    /** Signed in, never answered: the first-login picker should open. */
    needsAsking: onAccount && !saved?.answeredAt,
    /** Saves the picks (Skip saves them unchanged) and marks the question answered. */
    save,
  };
}
