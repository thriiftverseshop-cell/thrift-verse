import { ProductGridCard } from "@/components/_atomic/molecules";
import { cardBrandName } from "@/lib/brands";
import { productImageUri } from "@/lib/home-feed";
import { productDiscount } from "@/lib/product-discount";
import { countSaved, filterAndSortSaved, isSoldListing, type SavedFilter } from "@/lib/saved-filters";
import React from "react";
import { View } from "react-native";
import { ProfileProductGrid } from "../ProfileProductGrid";
import { SavedToolbar } from "../SavedToolbar";
import type { SavedTabProps } from "./SavedTab.types";

const FILTERED_EMPTY: Record<Exclude<SavedFilter, "all">, { title: string; description: string }> = {
  available: {
    title: "Everything you saved has sold",
    description: "One of each goes fast — check Sold for similar finds.",
  },
  sold: {
    title: "None of your saves have sold",
    description: "When a saved piece sells, it stays here so you can find something similar.",
  },
};

/**
 * Profile Saved tab (Flow 01 E3): hearted finds with All / Available / Sold
 * and a sort. A saved one-of-one that sold stays, washed out as SOLD with
 * "Gone — see similar →", which opens Explore on its category.
 */
export function SavedTab({
  products,
  loading,
  filter,
  onFilter,
  sort,
  onOpenSort,
  onRemove,
  onPressProduct,
  onSeeSimilar,
}: SavedTabProps) {
  const counts = countSaved(products);
  const shown = filterAndSortSaved(products, filter, sort);
  const empty =
    filter === "all" || counts.all === 0
      ? { icon: "heart" as const, title: "Nothing saved yet", description: "Tap the heart on any find to keep it here." }
      : { icon: "heart" as const, ...FILTERED_EMPTY[filter] };

  return (
    <View>
      {!loading && counts.all > 0 ? (
        <SavedToolbar counts={counts} filter={filter} onFilter={onFilter} sort={sort} onOpenSort={onOpenSort} />
      ) : null}
      <ProfileProductGrid
        items={shown}
        loading={loading}
        empty={empty}
        renderCard={(product, width) => {
          const sold = isSoldListing(product);
          return (
            <ProductGridCard
              width={width}
              title={product.title}
              brand={cardBrandName(product)}
              price={product.price}
              discount={productDiscount(product.details, product.price)}
              offerProduct={product}
              imageUri={productImageUri(product)}
              condition={product.condition}
              status={sold ? "sold" : undefined}
              sellerHandle={product.store?.store_username}
              meta={sold ? "Gone — see similar →" : undefined}
              saved
              onToggleSave={() => onRemove(product)}
              onPress={() => (sold ? onSeeSimilar(product) : onPressProduct(product))}
            />
          );
        }}
      />
    </View>
  );
}
