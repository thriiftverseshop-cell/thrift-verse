import { ExploreCategoryChips } from "@/components/explore/ExploreCategoryChips";
import { ExploreFilterRow } from "@/components/explore/ExploreFilterRow";
import ProductCard from "@/components/molecules/ProductCard";
import { ProductCardGridSkeleton } from "@/components/molecules/ProductCardSkeleton";
import { ExploreSearchBar } from "@/components/explore/ExploreSearchBar";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useLocalSearchParams } from "expo-router";
import { getAllAvailableProducts } from "@/lib/api-helpers";
import {
  filterProductsByCategory,
  filterProductsBySearch,
  ProductSortOption,
  sortProducts,
} from "@/lib/explore-helpers";
import { ProductWithStore } from "@/lib/types/database";
import { Ionicons } from "@expo/vector-icons";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  View,
} from "react-native";
import { colors } from "@/constants/tokens";

const PAGE_SIZE = 10;

interface HeaderProps {
  selectedCategories: string[];
  onToggle: (cat: string) => void;
  onClearAll: () => void;
  sortBy: ProductSortOption;
  onSortChange: (v: ProductSortOption) => void;
  hasActiveFilters: boolean;
  onClearFilters: () => void;
}

function ProductsListHeader({
  selectedCategories,
  onToggle,
  onClearAll,
  sortBy,
  onSortChange,
  hasActiveFilters,
  onClearFilters,
}: HeaderProps) {
  return (
    <View style={{ backgroundColor: colors.canvas, paddingBottom: 8 }}>
      <ExploreCategoryChips
        selected={selectedCategories}
        onToggle={onToggle}
        onClearAll={onClearAll}
      />
      <ExploreFilterRow
        sortBy={sortBy}
        onSortChange={onSortChange}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={onClearFilters}
      />
    </View>
  );
}

function ProductsEmptyLoading() {
  return (
    <View style={{ paddingHorizontal: 16 }}>
      <ProductCardGridSkeleton count={6} variant="grid" />
    </View>
  );
}

function ProductsEmptyState() {
  return (
    <View className="py-16 items-center px-4">
      <Ionicons name="cube-outline" size={56} color={colors.lineStrong} />
      <Typography variation="h4" style={{ color: colors.ink, marginTop: 12 }}>
        No products found
      </Typography>
      <Typography
        variation="body-sm"
        style={{ color: colors.inkFaint, marginTop: 4 }}
      >
        Try adjusting your filters
      </Typography>
    </View>
  );
}

export function ExploreProductsTab() {
  const { user } = useAuth();
  const params = useLocalSearchParams<{ category?: string }>();
  // Use stable primitive (string) so fetchPage doesn't recreate on every render
  const userId = user?.id;

  const [products, setProducts] = useState<ProductWithStore[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState(""); // set by ExploreSearchBar's onDebouncedChange
  const [selectedCategories, setSelectedCategories] = useState<string[]>(() =>
    params.category ? [params.category] : [],
  );
  const [sortBy, setSortBy] = useState<ProductSortOption>("newest");

  // Sync category filter when the URL param changes (e.g. user taps another
  // category tile from the buyer home while already on /explore).
  useEffect(() => {
    if (params.category) {
      setSelectedCategories([params.category]);
    }
  }, [params.category]);

  const pageRef = useRef(0);
  const fetchingRef = useRef(false);
  // Track hasMore in a ref so handleEndReached never has a stale closure
  const hasMoreRef = useRef(true);

  const fetchPage = useCallback(
    async (page: number, reset = false) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      try {
        const result = await getAllAvailableProducts(
          PAGE_SIZE,
          page * PAGE_SIZE,
        );
        const fetched = userId
          ? result.data.filter((p) => p.store_id !== userId)
          : result.data;
        hasMoreRef.current = result.data.length === PAGE_SIZE;
        setProducts((prev) => {
          const merged = reset ? fetched : [...prev, ...fetched];
          // Offset pagination + inserts can return the same product on a
          // later page. De-dupe by id so FlatList never gets two cells with
          // the same key (which makes them render stacked on each other).
          const seen = new Set<string>();
          return merged.filter((p) => {
            if (seen.has(p.id)) return false;
            seen.add(p.id);
            return true;
          });
        });
      } catch {
        // silently fail
      } finally {
        fetchingRef.current = false;
      }
    },
    [userId], // stable primitive — only changes on real login/logout
  );

  useEffect(() => {
    setLoading(true);
    pageRef.current = 0;
    hasMoreRef.current = true;
    fetchPage(0, true).finally(() => setLoading(false));
  }, [fetchPage]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    pageRef.current = 0;
    hasMoreRef.current = true;
    await fetchPage(0, true);
    setRefreshing(false);
  }, [fetchPage]);

  const handleEndReached = useCallback(() => {
    // Guards are ref-based to avoid stale-closure bugs: this callback is
    // memoized on [fetchPage] and would otherwise capture `loading`/`loadingMore`
    // from the first render and early-return forever.
    if (!hasMoreRef.current || fetchingRef.current) return;
    const nextPage = pageRef.current + 1;
    pageRef.current = nextPage;
    setLoadingMore(true);
    fetchPage(nextPage).finally(() => setLoadingMore(false));
  }, [fetchPage]);

  const hasActiveFilters = selectedCategories.length > 0 || sortBy !== "newest";

  const handleClearFilters = useCallback(() => {
    setSelectedCategories([]);
    setSortBy("newest");
  }, []);

  const filteredProducts = useMemo(() => {
    let r = filterProductsBySearch(products, searchQuery);
    r = filterProductsByCategory(r, selectedCategories);
    return sortProducts(r, sortBy);
  }, [products, searchQuery, selectedCategories, sortBy]);

  const toggleCategory = useCallback(
    (cat: string) =>
      setSelectedCategories((prev) =>
        prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat],
      ),
    [],
  );

  // searchInputValue intentionally excluded — search bar lives outside FlatList
  const renderListHeader = useCallback(
    () => (
      <ProductsListHeader
        selectedCategories={selectedCategories}
        onToggle={toggleCategory}
        onClearAll={() => setSelectedCategories([])}
        sortBy={sortBy}
        onSortChange={setSortBy}
        hasActiveFilters={hasActiveFilters}
        onClearFilters={handleClearFilters}
      />
    ),
    [selectedCategories, sortBy, toggleCategory, hasActiveFilters, handleClearFilters],
  );

  const renderListEmpty = useCallback(
    () => (loading ? <ProductsEmptyLoading /> : <ProductsEmptyState />),
    [loading],
  );

  const renderListFooter = useCallback(
    () =>
      loadingMore ? (
        <ActivityIndicator
          size="small"
          color={colors.ink}
          style={{ marginVertical: 16 }}
        />
      ) : null,
    [loadingMore],
  );

  // No onPress: ProductCard navigates to /product/:id itself, keeping props
  // stable per item so React.memo can skip re-renders during pagination.
  const renderItem = useCallback(
    ({ item }: { item: ProductWithStore }) => (
      <View style={{ width: "48%" }}>
        <ProductCard product={item} variant="grid" />
      </View>
    ),
    [],
  );

  // Stable extra-data signature so memoized rows still re-render when the
  // underlying list identity changes (refresh / filter), but not per-keystroke.
  const listExtraData = filteredProducts.length;

  return (
    <View style={{ flex: 1 }}>
      {/* Search bar is outside FlatList so it never remounts on keystroke */}
      <View
        style={{
          backgroundColor: colors.canvas,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 8,
        }}
      >
        <ExploreSearchBar
          onDebouncedChange={setSearchQuery}
          placeholder="Search products..."
        />
      </View>
      <FlatList
        data={filteredProducts}
        extraData={listExtraData}
        keyExtractor={(item) => item.id}
        numColumns={2}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderListEmpty}
        ListFooterComponent={renderListFooter}
        columnWrapperStyle={{
          justifyContent: "space-between",
          paddingHorizontal: 16,
        }}
        ItemSeparatorComponent={() => <View style={{ height: 14 }} />}
        contentContainerStyle={{ paddingBottom: 130 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.2}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.ink}
            colors={[colors.ink]}
          />
        }
        // Keep false: with numColumns + images, clipping recycled subviews
        // leaves ghost slivers of other cells bleeding through after a few
        // pages of infinite scroll.
        removeClippedSubviews={false}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        scrollEventThrottle={16}
        renderItem={renderItem}
      />
    </View>
  );
}
