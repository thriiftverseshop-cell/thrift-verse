import { StoreResultRow } from "@/components/_atomic/molecules";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import React from "react";
import type { StoreRowProps } from "./StoreRow.types";

/**
 * Maps a store profile onto StoreResultRow. The meta line uses what profiles
 * actually have — account type and district; there are no follower counts or
 * specialties yet.
 */
export function StoreRow({ store, following, onToggleFollow, onPress }: StoreRowProps) {
  const kind = store.seller_type === "store" ? "Store" : "Closet";
  const meta = [kind, store.seller_data?.district].filter(Boolean).join(" · ");

  return (
    <StoreResultRow
      name={store.name || `@${store.store_username}`}
      avatarUri={store.profile_image ? getProfileImageUrl(store.profile_image) : null}
      verified={Boolean(store.is_verified)}
      meta={meta}
      following={following}
      onToggleFollow={onToggleFollow}
      onPress={onPress}
    />
  );
}
