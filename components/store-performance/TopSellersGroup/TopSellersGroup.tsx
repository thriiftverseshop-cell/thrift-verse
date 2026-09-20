import { GroupLink, ListGroup } from "@/components/_atomic/molecules";
import { TopProductRow } from "@/components/seller-performance";
import { formatCount } from "@/lib/format-count";
import { formatRupees } from "@/lib/format-currency";
import { getProductImageUrl } from "@/lib/storage-helpers";
import { useRouter } from "expo-router";
import React from "react";
import type { TopSellersGroupProps } from "./TopSellersGroup.types";

/**
 * Best sellers as ranked TopProductRows — the top five on store Performance,
 * every one on the Top sellers page. A row opens its product when the sale
 * points at one (multi-item orders only keep the item's name).
 */
export function TopSellersGroup({ products, label = "Top sellers", limit, onViewAll }: TopSellersGroupProps) {
  const router = useRouter();
  const shown = limit === undefined ? products : products.slice(0, limit);
  const hasMore = limit !== undefined && products.length > limit;

  return (
    <ListGroup
      label={label}
      action={hasMore && onViewAll ? <GroupLink label={`View all ${formatCount(products.length)}`} onPress={onViewAll} /> : undefined}
    >
      {shown.map((product, index) => (
        <TopProductRow
          key={product.key}
          rank={index + 1}
          thumb={product.cover_image ? getProductImageUrl(product.cover_image) : undefined}
          title={product.title}
          meta={`${formatCount(product.qty)} sold`}
          amount={formatRupees(Math.round(product.net))}
          onPress={() => {
            if (product.product_id) router.push(`/product/${product.product_id}` as never);
          }}
        />
      ))}
    </ListGroup>
  );
}
