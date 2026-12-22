import { LineIcon } from "@/components/_atomic/atoms";
import { EmptyState, ProductGridCard } from "@/components/_atomic/molecules";
import { Button } from "@/components/ui/Button";
import { colors, iconSizes, spacing } from "@/constants/tokens";
import { cardBrandName } from "@/lib/brands";
import { productImageUri } from "@/lib/home-feed";
import { listingMeta, listingStatus } from "@/lib/listing-status";
import { productDiscount } from "@/lib/product-discount";
import React from "react";
import { StyleSheet, View } from "react-native";
import { ProfileProductGrid } from "../ProfileProductGrid";
import type { ListingsTabProps } from "./ListingsTab.types";

/**
 * Profile Listings tab (Flow 01 E): every listing with its state (ACTIVE / IN
 * REVIEW / SOLD) and "Listed 3 days ago · 2 saves". Adding lives on the
 * header's "List item" button; the empty tab repeats it as a tappable picture
 * and a button, so a new closet can't miss how to sell.
 */
export function ListingsTab({ listings, saveCounts, loading, onAddItem, onPressListing }: ListingsTabProps) {
  if (!loading && listings.length === 0) {
    return (
      <View style={styles.empty}>
        <EmptyState
          icon="hanger"
          title="No listings yet"
          description="Add your first piece — it goes live under your @handle."
          onAdd={onAddItem}
          addLabel="List your first item"
        />
        <View style={styles.cta}>
          <Button
            label="List your first item"
            onPress={onAddItem}
            icon={<LineIcon name="plus" size={iconSizes.sm} color={colors.white} strokeWidth={2.4} />}
          />
        </View>
      </View>
    );
  }

  return (
    <ProfileProductGrid
      items={listings}
      loading={loading}
      empty={{ icon: "hanger", title: "No listings yet", description: "" }}
      renderCard={(product, width) => (
        <ProductGridCard
          width={width}
          title={product.title}
          brand={cardBrandName(product)}
          price={product.price}
          discount={productDiscount(product.details, product.price)}
          offerProduct={product}
          imageUri={productImageUri(product)}
          status={listingStatus(product)}
          meta={listingMeta(product, saveCounts[product.id])}
          onPress={() => onPressListing(product)}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  empty: { paddingTop: spacing.md },
  cta: { paddingHorizontal: spacing.gutter },
});
