import { LineIcon } from "@/components/_atomic/atoms";
import { EmptyState, SelectableChip } from "@/components/_atomic/molecules";
import { Input } from "@/components/ui/Input/Input";
import { Typography } from "@/components/ui/Typography";
import { colors, iconSizes, radius, spacing } from "@/constants/tokens";
import React from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { ShopProductRow } from "../ShopProductRow";
import { shopEmptyCopy, shopStatusChips } from "../shopModels";
import type { ShopProductsProps } from "./ShopProducts.types";

/**
 * My Shop → Products: find an item, narrow by what it's doing, then the shelf
 * itself as rows. There is no Add button here on purpose — the bar's "+" is
 * the one door into creating, and what it makes lands on this screen.
 */
export function ShopProducts({
  products,
  counts,
  status,
  onStatusChange,
  query,
  onQueryChange,
  loading,
  hasAnyProduct,
  onPressProduct,
}: ShopProductsProps) {
  const empty = shopEmptyCopy(status, query, hasAnyProduct);

  return (
    <View>
      <View style={styles.search}>
        <Input
          placeholder="Search your products…"
          value={query}
          onChangeText={onQueryChange}
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Search your products"
          leftIcon={<LineIcon name="search" size={iconSizes.md} color={colors.inkFaint} strokeWidth={2} />}
        />
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        keyboardShouldPersistTaps="handled"
        accessibilityRole="radiogroup"
        accessibilityLabel="Filter products by status"
      >
        {shopStatusChips(counts).map((chip) => (
          <SelectableChip
            key={chip.value}
            size="sm"
            label={chip.label}
            count={chip.count}
            selected={chip.value === status}
            onPress={() => onStatusChange(chip.value)}
          />
        ))}
      </ScrollView>

      {loading && products.length === 0 ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.ink} />
        </View>
      ) : products.length === 0 ? (
        <View style={styles.empty}>
          <EmptyState icon="tag" title={empty.title} description={empty.description} />
        </View>
      ) : (
        <View style={styles.list}>
          {products.map((product, index) => (
            <ShopProductRow
              key={product.id}
              product={product}
              isLast={index === products.length - 1}
              onPress={() => onPressProduct(product)}
            />
          ))}
        </View>
      )}

      {/* caption = 12/16 */}
      {products.length === 0 ? null : (
        <Typography variation="caption" style={styles.footnote}>
          Add with the + below — products and reels both land here.
        </Typography>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  search: { paddingTop: 12, paddingHorizontal: spacing.gutter },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.gutter, paddingVertical: 12 },
  loading: { paddingVertical: spacing.section, alignItems: "center" },
  empty: { paddingVertical: spacing.lg },
  list: {
    marginHorizontal: spacing.gutter,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.img,
    overflow: "hidden",
  },
  footnote: { marginTop: 12, paddingHorizontal: spacing.section, color: colors.inkFaint, textAlign: "center" },
});
