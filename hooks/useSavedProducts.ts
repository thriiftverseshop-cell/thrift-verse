import { useAuth } from "@/contexts/AuthContext";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { Events, track } from "@/lib/analytics/events";
import { productParams } from "@/lib/analytics/params";
import { loadSavedProducts, toggleSavedProduct } from "@/store/savedProductsSlice";
import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useState } from "react";

const NONE: string[] = [];

/** What a heart knows about its product, for wishlist events. All optional. */
export type SavedProductInfo = {
  category?: string | null;
  subcategory_name?: string | null;
  brand_name?: string | null;
  brand_id?: string | null;
  store_id?: string | null;
  price?: number | null;
};

/** Copy for the sign-in prompt a guest sees after tapping a heart. */
export const SAVE_AUTH_PROMPT = {
  title: "Sign in to save this find",
  description: "Hearted pieces wait in your profile's Saved tab for when you come back.",
};

/**
 * Hearts for product cards. Every screen that calls this shares one list of
 * saved ids (store/savedProductsSlice), so a heart tapped on Home is already
 * filled in Explore and in the profile's Saved tab. Guests get a sign-in
 * prompt (savePromptOpen) instead.
 */
export function useSavedProducts() {
  const { user } = useAuth();
  const userId = user?.id;
  const dispatch = useAppDispatch();
  const saved = useAppSelector((state) => state.savedProducts);
  const [savePromptOpen, setSavePromptOpen] = useState(false);

  useEffect(() => {
    if (userId) dispatch(loadSavedProducts({ userId }));
  }, [userId, dispatch]);

  const mine = userId !== undefined && saved.userId === userId;
  const savedIds = mine ? saved.ids : NONE;

  const isSaved = useCallback((productId: string) => savedIds.includes(productId), [savedIds]);

  const toggleSave = useCallback(
    (productId: string, product?: SavedProductInfo) => {
      if (!userId) {
        setSavePromptOpen(true);
        return;
      }
      const save = !savedIds.includes(productId);
      if (save) Haptics.selectionAsync().catch(() => {});
      // Counted once the write lands; the heart flips optimistically before it.
      dispatch(toggleSavedProduct({ userId, productId, save }))
        .unwrap()
        .then(() =>
          track(save ? Events.PRODUCT_SAVED : Events.PRODUCT_UNSAVED, productParams({ ...product, id: productId })),
        )
        .catch(() => {});
    },
    [userId, savedIds, dispatch],
  );

  return {
    savedIds,
    /** True once the saved ids have loaded (or failed) for this user. */
    ready: mine && (saved.status === "ready" || saved.status === "unavailable"),
    isSaved,
    toggleSave,
    reload: () => {
      if (userId) dispatch(loadSavedProducts({ userId, force: true }));
    },
    savePromptOpen,
    closeSavePrompt: () => setSavePromptOpen(false),
  };
}
