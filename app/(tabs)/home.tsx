import { RefreshScrollView } from "@/components/atoms/RefreshScrollView";
import {
  BuyerHomeView,
  HomeBrowseSection,
  HomeExploreSearchBar,
  HomeGreetingHeader,
  HomeRecentOrders,
  RevenueOverview,
  StorefrontCard,
  WeeklyPerformanceCard,
} from "@/components/home-v2";
import { useAuth } from "@/contexts/AuthContext";
import { useTour } from "@/contexts/TourContext";
import { useRefresh } from "@/hooks/useRefresh";
import {
  getOrdersBySeller,
  getProductsByStoreId,
} from "@/lib/database-helpers";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import { applyDefaultFromSellerType } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import dayjs from "dayjs";
import { useFocusEffect } from "expo-router";
import { FullScreenLoader } from "@/components/atoms/FullScreenLoader";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ScrollView, StatusBar, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface ProfileRevenue {
  pendingAmount: number;
  confirmedAmount: number;
  withdrawnAmount: number;
  withdrawalHistory: any[];
}

interface OrderData {
  id: string;
  short_id?: string;
  buyer_name: string;
  amount: number;
  earnings: number;
  shipping_fee: number;
  status: string;
  created_at: string;
  product?: {
    id: string;
    title: string;
    cover_image: string;
  } | null;
}

interface WeeklyData {
  data: number[];
  labels: string[];
  total: number;
  lastWeekTotal: number;
  growthPercent: number;
  highlightIndex: number;
}

const initialWeekly: WeeklyData = {
  data: [0, 0, 0, 0, 0, 0, 0],
  labels: ["M", "T", "W", "T", "F", "S", "S"],
  total: 0,
  lastWeekTotal: 0,
  growthPercent: 0,
  highlightIndex: dayjs().day() === 0 ? 6 : dayjs().day() - 1,
};

export default function HomeScreen() {
  const { user } = useAuth();
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const { isActive, isTransitioning, currentStep, registerTarget, measureAndSetSpotlight } =
    useTour();
  const searchBarRef = useRef<View>(null);
  const browseSectionRef = useRef<View>(null);
  const scrollViewRef = useRef<ScrollView>(null);
  const unreadCount = useAppSelector(
    (state) => state.notifications.unreadCount,
  );
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  const uiHydrated = useAppSelector((state) => state.ui.hydrated);
  const userOverride = useAppSelector((state) => state.ui.userOverride);

  // If the user has never explicitly toggled, derive the default view from
  // their seller_type once the profile loads: closet → buyer, store → seller.
  useEffect(() => {
    if (!uiHydrated || userOverride) return;
    if (!profile) return;
    dispatch(applyDefaultFromSellerType(profile.seller_type));
  }, [uiHydrated, userOverride, profile, dispatch]);

  const [recentOrders, setRecentOrders] = useState<OrderData[]>([]);
  const [weeklyData, setWeeklyData] = useState<WeeklyData>(initialWeekly);

  const loadDashboardData = useCallback(async () => {
    if (!user) return;

    // Wait until we know which mode the user is in (avoids a flash of seller
    // content for users who persisted into buyer mode).
    if (!uiHydrated) return;

    // Skip seller-only data fetches while the user is viewing buyer home.
    if (homeMode !== "seller") return;

    try {
      dispatch(fetchUserProfile(user.id));

      const ordersResult = await getOrdersBySeller(user.id);
      const realOrders = ordersResult.success ? ordersResult.data : [];

      let orderItems: OrderData[] = [];

      if (realOrders.length > 0) {
        orderItems = realOrders.map((order: any) => {
          const shippingFee = order.shipping_fee || 0;
          const earnings = (order.amount || 0) - shippingFee;
          return {
            id: order.id,
            short_id: order.short_id,
            buyer_name: order.buyer_name,
            amount: order.amount || 0,
            earnings,
            shipping_fee: shippingFee,
            status: order.status,
            created_at: order.created_at,
            product: order.product,
          };
        });
      } else {
        const { data: soldProducts } = await getProductsByStoreId({
          storeId: user.id,
          status: "out_of_stock",
          limit: 100,
        });

        if (soldProducts && soldProducts.length > 0) {
          orderItems = soldProducts.map((product: any) => ({
            id: product.id,
            buyer_name: "Customer",
            amount: product.price,
            earnings: product.price,
            shipping_fee: 0,
            status:
              dayjs().diff(
                dayjs(product.updated_at || product.created_at),
                "day",
              ) > 7
                ? "completed"
                : "pending",
            created_at: product.updated_at || product.created_at,
            product: {
              id: product.id,
              title: product.title,
              cover_image: product.cover_image,
            },
          }));
        }
      }

      setRecentOrders(orderItems.slice(0, 3));
      setWeeklyData(calculateWeeklyData(orderItems));
    } catch (error) {
      console.error("Error loading home data:", error);
    }
  }, [user, dispatch, homeMode, uiHydrated]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData]),
  );

  useEffect(() => {
    registerTarget("home_search", searchBarRef);
    registerTarget("home_browse", browseSectionRef);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isActive || isTransitioning) return;
    if (currentStep?.key === "home_search") {
      scrollViewRef.current?.scrollTo({ y: 0, animated: true });
      const timer = setTimeout(() => {
        measureAndSetSpotlight("home_search");
      }, 200);
      return () => clearTimeout(timer);
    } else if (currentStep?.key === "home_browse") {
      scrollViewRef.current?.scrollToEnd({ animated: true });
      const timer = setTimeout(() => {
        measureAndSetSpotlight("home_browse");
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [isActive, isTransitioning, currentStep?.key, measureAndSetSpotlight]); // eslint-disable-line react-hooks/exhaustive-deps

  const { refreshing, onRefresh } = useRefresh(loadDashboardData);

  const revenue = profile?.revenue as ProfileRevenue | undefined;
  const firstName = (profile?.name || "there").split(" ")[0];
  const avatarUrl = profile?.profile_image
    ? getProfileImageUrl(profile.profile_image)
    : null;

  // Only block the very first paint until we know which mode to render. After
  // that, data fetches happen silently and the UI stays responsive — toggling
  // modes never shows a full-screen loader. homeMode can briefly be null after
  // hydrate while we wait for the profile to load the seller_type default.
  if (!uiHydrated || !homeMode) {
    return (
      <SafeAreaView
        className="flex-1"
        style={{ backgroundColor: "#FAF7F2" }}
        edges={["top"]}
      >
        <StatusBar barStyle="dark-content" />
        <FullScreenLoader />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: "#FAF7F2" }}
      edges={["top"]}
    >
      <StatusBar barStyle="dark-content" />
      <RefreshScrollView ref={scrollViewRef} refreshing={refreshing} onRefresh={onRefresh}>
        <HomeGreetingHeader
          name={firstName}
          avatarUrl={avatarUrl}
          unreadCount={unreadCount}
        />

        {homeMode === "buyer" ? (
          <BuyerHomeView />
        ) : (
          <>
            <View ref={searchBarRef} collapsable={false}>
              <HomeExploreSearchBar />
            </View>

            {profile?.store_username && (
              <StorefrontCard
                storeUsername={profile.store_username}
                storeName={profile.name || profile.store_username}
              />
            )}

            <RevenueOverview
              pendingAmount={revenue?.pendingAmount || 0}
              confirmedAmount={revenue?.confirmedAmount || 0}
              withdrawnAmount={revenue?.withdrawnAmount || 0}
            />

            <WeeklyPerformanceCard
              data={weeklyData.data}
              labels={weeklyData.labels}
              highlightIndex={weeklyData.highlightIndex}
              growthPercent={weeklyData.growthPercent}
            />

            <HomeRecentOrders orders={recentOrders} />

            <View ref={browseSectionRef} collapsable={false}>
              <HomeBrowseSection />
            </View>
          </>
        )}
      </RefreshScrollView>
    </SafeAreaView>
  );
}

function calculateWeeklyData(orders: OrderData[]): WeeklyData {
  const today = dayjs();
  const labels: string[] = [];
  const data: number[] = [];
  let total = 0;
  let highlightIndex = 0;

  // Mon..Sun of the current week (start Monday)
  const startOfWeek = today.startOf("week").add(1, "day"); // Monday

  for (let i = 0; i < 7; i++) {
    const date = startOfWeek.add(i, "day");
    const dayLetter = ["M", "T", "W", "T", "F", "S", "S"][i];
    labels.push(dayLetter);

    if (date.isSame(today, "day")) highlightIndex = i;

    const dayRevenue = orders
      .filter((o) => dayjs(o.created_at).isSame(date, "day"))
      .reduce((sum, o) => sum + (o.earnings || 0), 0);

    data.push(dayRevenue);
    total += dayRevenue;
  }

  // Last week total for growth %
  const lastWeekStart = startOfWeek.subtract(7, "day");
  const lastWeekEnd = startOfWeek.subtract(1, "day");
  const lastWeekTotal = orders
    .filter((o) => {
      const d = dayjs(o.created_at);
      return (
        d.isAfter(lastWeekStart.subtract(1, "second")) &&
        d.isBefore(lastWeekEnd.add(1, "day"))
      );
    })
    .reduce((sum, o) => sum + (o.earnings || 0), 0);

  const growthPercent =
    lastWeekTotal > 0
      ? Math.round(((total - lastWeekTotal) / lastWeekTotal) * 100)
      : total > 0
        ? 100
        : 0;

  return { data, labels, total, lastWeekTotal, growthPercent, highlightIndex };
}
