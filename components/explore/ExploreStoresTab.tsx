import { ExploreSearchBar } from "@/components/explore/ExploreSearchBar";
import StoreCard from "@/components/molecules/StoreCard";
import { StoreCardSkeleton } from "@/components/molecules/StoreCardSkeleton";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { getAllStores } from "@/lib/api-helpers";
import { filterStoresBySearch, sortStores } from "@/lib/explore-helpers";
import { Profile } from "@/lib/types/database";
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

export function ExploreStoresTab() {
  const { user } = useAuth();
  const userId = user?.id;

  const [stores, setStores] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState(""); // set by ExploreSearchBar's onDebouncedChange
  const pageRef = useRef(0);
  const fetchingRef = useRef(false);
  const hasMoreRef = useRef(true);

  const fetchPage = useCallback(
    async (page: number, reset = false) => {
      if (fetchingRef.current) return;
      fetchingRef.current = true;
      try {
        const result = await getAllStores(PAGE_SIZE, page * PAGE_SIZE);
        const fetched = userId
          ? result.data.filter((s) => s.id !== userId)
          : result.data;
        hasMoreRef.current = result.data.length === PAGE_SIZE;
        setStores((prev) => {
          const merged = reset ? fetched : [...prev, ...fetched];
          // De-dupe by id: offset pagination can return the same store on a
          // later page, which would give FlatList duplicate keys and stack
          // cells on top of each other.
          const seen = new Set<string>();
          return merged.filter((s) => {
            if (seen.has(s.id)) return false;
            seen.add(s.id);
            return true;
          });
        });
      } catch {
        // silently fail
      } finally {
        fetchingRef.current = false;
      }
    },
    [userId],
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
    if (loadingMore || !hasMoreRef.current || loading || fetchingRef.current)
      return;
    const nextPage = pageRef.current + 1;
    pageRef.current = nextPage;
    setLoadingMore(true);
    fetchPage(nextPage).finally(() => setLoadingMore(false));
  }, [loadingMore, loading, fetchPage]);

  const filteredStores = useMemo(
    () => sortStores(filterStoresBySearch(stores, searchQuery), "newest"),
    [stores, searchQuery],
  );

  const renderListHeader = useCallback(
    () => <View style={{ backgroundColor: colors.canvas, height: 8 }} />,
    [],
  );

  const ListEmptyComponent = useMemo(() => {
    if (loading) {
      return (
        <View>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ paddingHorizontal: 16 }}>
              <StoreCardSkeleton />
            </View>
          ))}
        </View>
      );
    }
    return (
      <View className="py-16 items-center px-4">
        <Ionicons name="storefront-outline" size={56} color={colors.lineStrong} />
        <Typography variation="h4" style={{ color: colors.ink, marginTop: 12 }}>
          No stores found
        </Typography>
      </View>
    );
  }, [loading]);

  return (
    <View style={{ flex: 1 }}>
      {/* Search bar is outside FlatList so it never remounts on keystroke */}
      <View
        style={{
          backgroundColor: colors.canvas,
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: 4,
        }}
      >
        <ExploreSearchBar
          onDebouncedChange={setSearchQuery}
          placeholder="Search stores..."
        />
      </View>
      <FlatList
        data={filteredStores}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={ListEmptyComponent}
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator
              size="small"
              color={colors.ink}
              style={{ marginVertical: 16 }}
            />
          ) : null
        }
        contentContainerStyle={{ paddingBottom: 130 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.2}
        // Keep false: clipping recycled image subviews leaves ghost slivers
        // of other cells bleeding through after a few pages of infinite scroll.
        removeClippedSubviews={false}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={colors.ink}
            colors={[colors.ink]}
          />
        }
        renderItem={({ item }) => (
          <View style={{ paddingHorizontal: 16 }}>
            <StoreCard store={item} />
          </View>
        )}
      />
    </View>
  );
}
