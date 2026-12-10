import { RequestEmptyState } from "@/components/buyer-requests/RequestEmptyState";
import { colors } from "@/constants/tokens";
import { usePagedList } from "@/hooks/usePagedList";
import { useReelFeed } from "@/hooks/useReelFeed";
import { Events, track } from "@/lib/analytics/events";
import { getBrandCounts } from "@/lib/brand-api";
import type { BrandCount } from "@/lib/brands";
import { activeSubcategories, validSubcategoryId } from "@/lib/categories";
import { SHOP_DEPARTMENTS, usesDepartment } from "@/lib/departments";
import { DEFAULT_FILTERS } from "@/lib/explore-filters";
import { searchProducts } from "@/lib/explore-search";
import { isNearEnd } from "@/lib/scroll-helpers";
import { productInPickedCategories } from "@/lib/shopping-preferences";
import type { ProductWithStore } from "@/lib/types/database";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { BrandChipRow } from "../BrandChipRow";
import { CategoryChipRow } from "../CategoryChipRow";
import { DepartmentTabs } from "../DepartmentTabs";
import { PicksChipRow } from "../PicksChipRow";
import { ProductMasonry } from "../ProductMasonry";
import { SubcategoryChipRow } from "../SubcategoryChipRow";
import type { DiscoveryViewProps } from "./DiscoveryView.types";

const PAGE_SIZE = 20;

/**
 * Explore before a search: category chips over an endless staggered mosaic of
 * listings, with reels mixed in. A picked category with sub-categories adds a
 * second chip row that narrows it further, and a third row of the brands
 * listed there (075) narrows it by brand. Women / Men / Kids tabs (081) sit
 * over it all and narrow every row below. Opened with the buyer's picks,
 * their chips replace the category rows and narrow the mosaic until removed.
 */
export function DiscoveryView({
  category,
  onSelectCategory,
  department,
  onSelectDepartment,
  picks,
  onChangePicks,
  isSaved,
  onToggleSave,
  bottomPadding,
  header,
}: DiscoveryViewProps) {
  const router = useRouter();
  const categories = useAppSelector((state) => state.categories.categories);
  const categoryRow = categories.find((c) => c.name === category);
  const subcategories = activeSubcategories(categoryRow);
  // The sub-category belongs to the category it was picked under; picking
  // another category quietly drops it.
  const [subcategoryPick, setSubcategoryPick] = useState<string | null>(null);
  const subcategoryId = picks ? null : validSubcategoryId(categoryRow, subcategoryPick);

  // Brands of the listings in this category / sub-category. A brand pick
  // belongs to the list it was made in, so a new list drops it. Before 075
  // the list is always empty and the row never shows.
  const brandScope = picks || !category ? null : `${category}:${subcategoryId ?? "all"}`;
  const [brandCounts, setBrandCounts] = useState<{ scope: string; brands: BrandCount[] } | null>(null);
  const [brandPick, setBrandPick] = useState<{ scope: string; id: string } | null>(null);
  useEffect(() => {
    if (!brandScope || !category) return;
    let active = true;
    getBrandCounts(category, subcategoryId).then((brands) => {
      if (active) setBrandCounts({ scope: brandScope, brands });
    });
    return () => {
      active = false;
    };
  }, [brandScope, category, subcategoryId]);
  const brands = brandScope && brandCounts?.scope === brandScope ? brandCounts.brands : [];
  const brandId = brandScope && brandPick?.scope === brandScope ? brandPick.id : null;

  // Picks win over a category and a department: their rows aren't showing while they are.
  const shopDepartment = picks ? null : department;
  const fetchPage = useCallback(
    (offset: number, limit: number) =>
      searchProducts(
        {
          query: "",
          category: picks ? null : category,
          subcategoryId,
          brandId,
          filters: { ...DEFAULT_FILTERS, department: shopDepartment },
          picks,
        },
        offset,
        limit,
      ),
    [category, subcategoryId, brandId, shopDepartment, picks],
  );
  const listKey = picks
    ? `discovery:picks:${JSON.stringify(picks)}`
    : `discovery:${shopDepartment ?? "everyone"}:${category}:${subcategoryId ?? "all"}:${brandId ?? "any"}`;
  const departmentName = SHOP_DEPARTMENTS.find((d) => d.value === shopDepartment)?.label.toLowerCase();
  // A category without departments (Books) has nothing under Women, so picking
  // one goes back to All categories.
  const selectDepartment = (next: typeof department) => {
    track(next ? Events.FILTER_APPLIED : Events.FILTER_CLEARED, {
      screen: "explore",
      filter_name: "department",
      filter_value: next ?? undefined,
      category: category ?? undefined,
    });
    onSelectDepartment(next);
    if (next && categoryRow && !usesDepartment(categoryRow)) onSelectCategory(null);
  };
  const list = usePagedList<ProductWithStore>(listKey, fetchPage, PAGE_SIZE);
  const reelFeed = useReelFeed({ scope: "for_you" });
  // A reel has no category of its own; it belongs to its tagged items'
  // categories. Its items carry no sub-category, brand or department, so picking one shows no reels.
  const reels = picks
    ? reelFeed.reels.filter((reel) => reel.products.some((product) => productInPickedCategories(product, picks)))
    : subcategoryId || brandId || shopDepartment
      ? []
      : category
        ? reelFeed.reels.filter((reel) => reel.products.some((product) => product.category === category))
        : reelFeed.reels;

  const loadMore = () => {
    list.loadMore();
    reelFeed.loadMore();
  };
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await Promise.all([list.refresh(), reelFeed.refresh()]);
    setRefreshing(false);
  };

  return (
    <>
      {picks ? (
        <PicksChipRow picks={picks} onChange={onChangePicks} />
      ) : (
        <>
          <DepartmentTabs selected={shopDepartment} onSelect={selectDepartment} />
          <CategoryChipRow selected={category} onSelect={onSelectCategory} onlyDepartments={shopDepartment !== null} />
          <SubcategoryChipRow
            options={subcategories}
            selected={subcategoryId}
            onSelect={(id) => {
              track(id ? Events.FILTER_APPLIED : Events.FILTER_CLEARED, {
                screen: "explore",
                filter_name: "sub_category",
                filter_value: subcategories.find((sub) => sub.id === id)?.name,
                category: category ?? undefined,
              });
              setSubcategoryPick(id);
            }}
          />
          <BrandChipRow
            brands={brands}
            selected={brandId}
            onSelect={(id) => {
              track(id ? Events.FILTER_APPLIED : Events.FILTER_CLEARED, {
                screen: "explore",
                filter_name: "brand",
                filter_value: brands.find((brand) => brand.id === id)?.name,
                category: category ?? undefined,
              });
              setBrandPick(id && brandScope ? { scope: brandScope, id } : null);
            }}
          />
        </>
      )}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={200}
        onScroll={(event) => isNearEnd(event) && loadMore()}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.ink} />}
      >
        {header}
        {!list.loading && list.items.length === 0 ? (
<<<<<<< Updated upstream
          <RequestEmptyState
            source="app_explore_empty"
            title="Nothing here yet"
            description={
              picks
                ? "Nothing matches your picks right now. Remove a chip to see more."
                : category
                  ? brandId
                    ? `No ${brands.find((brand) => brand.id === brandId)?.name ?? "listings of this brand"} here right now.`
                    : `No ${(subcategories.find((sub) => sub.id === subcategoryId)?.name ?? category).toLowerCase()} listed right now.`
                  : "New finds show up here as closets list them."
            }
            category={picks ? null : category}
          />
=======
          <View style={styles.emptyWrap}>
            <EmptyState
              title="Nothing here yet"
              description={
                picks
                  ? "Nothing matches your picks right now. Remove a chip to see more."
                  : category
                    ? brandId
                      ? `No ${brands.find((brand) => brand.id === brandId)?.name ?? "listings of this brand"} here right now.`
                      : `No ${(subcategories.find((sub) => sub.id === subcategoryId)?.name ?? category).toLowerCase()}${departmentName ? ` for ${departmentName}` : ""} listed right now.`
                    : departmentName
                      ? `Nothing for ${departmentName} listed right now.`
                      : "New finds show up here as closets list them."
              }
            />
          </View>
>>>>>>> Stashed changes
        ) : (
          <ProductMasonry
            products={list.items}
            reels={reels}
            // The first load waits for reels too, so they don't land later and reshuffle the columns.
            loading={list.loading || (reelFeed.loading && !refreshing)}
            onPressProduct={(product) => router.push(`/product/${product.id}` as never)}
            onPressReel={(reel) => router.push(`/reel/${reel.id}?source=for_you` as never)}
            isSaved={isSaved}
            onToggleSave={onToggleSave}
          />
        )}
        {list.loadingMore ? (
          <View style={styles.footer}>
            <ActivityIndicator color={colors.ink} />
          </View>
        ) : null}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1 },
  footer: { paddingVertical: 20 },
});
