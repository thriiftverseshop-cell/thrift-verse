import { AddEntryBar, ProductGridCard } from "@/components/_atomic/molecules";
import { spacing } from "@/constants/tokens";
import { productImageUri } from "@/lib/home-feed";
import { listingMeta, listingStatus } from "@/lib/listing-status";
import React from "react";
import { StyleSheet, View } from "react-native";
import { ProfileProductGrid } from "../ProfileProductGrid";
import type { ListingsTabProps } from "./ListingsTab.types";

/**
 * Profile Listings tab (Flow 01 E): the "Add item" bar, then every listing
 * with its state (ACTIVE / IN REVIEW / SOLD) and "Listed 3 days ago · 2 saves".
 */
export function ListingsTab({ listings, saveCounts, loading, onAddItem, onPressListing }: ListingsTabProps) {
  return (
    <View>
      <View style={styles.addBar}>
        <AddEntryBar label="Add item" hint="live in a minute" onPress={onAddItem} />
      </View>
      <ProfileProductGrid
        items={listings}
        loading={loading}
        empty={{
          icon: "hanger",
          title: "No listings yet",
          description: "Add your first piece — it goes live under your @handle.",
        }}
        renderCard={(product, width) => (
          <ProductGridCard
            width={width}
            title={product.title}
            price={product.price}
            imageUri={productImageUri(product)}
            status={listingStatus(product)}
            meta={listingMeta(product, saveCounts[product.id])}
            onPress={() => onPressListing(product)}
          />
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  addBar: { paddingTop: spacing.md, paddingHorizontal: spacing.gutter },
});
