import {
  PlusJakartaSans_200ExtraLight,
  PlusJakartaSans_300Light,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from "@expo-google-fonts/plus-jakarta-sans";
import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "expo-router/react-navigation";
import { useFonts } from "expo-font";
import { router, Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import "react-native-reanimated";
import "../global.css";

import { AnalyticsSync } from "@/components/analytics/AnalyticsSync";
import { PostHogScreenTracker } from "@/components/analytics/PostHogScreenTracker";
import { AnimatedSplash } from "@/components/app-launch";
import { PostHogSync } from "@/components/analytics/PostHogSync";
import { ForceUpdateModal } from "@/components/modals/ForceUpdateModal";
import { PhoneRequiredGate } from "@/components/modals/PhoneRequiredGate";
import { SellerReviewGate } from "@/components/modals/SellerReviewGate";
import { OfflineBanner } from "@/components/network";
import { StoreVerificationFrame } from "@/components/store-verification";
import { NotificationSync } from "@/components/notifications/NotificationSync";
import { HomeModeSync } from "@/components/profile/HomeModeSync";
import { ProfileSync } from "@/components/profile/ProfileSync";
import { TourOverlay } from "@/components/organisms/TourOverlay";
import { AuthProvider } from "@/contexts/AuthContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { TourProvider } from "@/contexts/TourContext";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useAppUpdate } from "@/hooks/useAppUpdate";
import { initClarity } from "@/lib/analytics/clarity";
import { Events, track } from "@/lib/analytics/events";
import {
  addNotificationReceivedListener,
  addNotificationResponseReceivedListener,
  initializePushNotifications,
} from "@/lib/push-notifications";
import { fetchNotifications, fetchUnreadCount, store } from "@/store";
import * as Sentry from "@sentry/react-native";
import * as Updates from "expo-updates";
import { PostHogProvider } from "posthog-react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Provider } from "react-redux";
import { colors } from "@/constants/tokens";

// Production only. `enabled: !__DEV__` already stopped events from being sent,
// but init still built the client and started the Session Replay and feedback
// integrations — work with nothing to show for it when nothing is transmitted.
// Skipping init outright also keeps Sentry off the dev startup path entirely.
if (!__DEV__) {
  Sentry.init({
    dsn: "https://ab2b2f8db939702cd141915db19a54eb@o4510834233114624.ingest.us.sentry.io/4510834234425344",

    // No IP address, cookies or request bodies on events: the analytics doc
    // rules out personal data in error reports. The user is still known by id.
    sendDefaultPii: false,
    enableLogs: true,

    // Performance: a sample of sessions records app start and each screen's
    // load (time to initial display, per route), for the slowest-screens
    // report. Crash-free users / sessions come from release health, on by default.
    tracesSampleRate: 0.2,

    // Configure Session Replay
    replaysSessionSampleRate: 0.1,
    replaysOnErrorSampleRate: 1,
    integrations: [
      Sentry.mobileReplayIntegration(),
      Sentry.feedbackIntegration(),
      Sentry.expoRouterIntegration({ enableTimeToInitialDisplay: true }),
    ],
  });
}

// Microsoft Clarity (heatmaps + session recordings). A no-op in Expo Go; see
// lib/analytics/clarity.ts.
initClarity();

// Prevent auto-hiding the splash screen
SplashScreen.preventAutoHideAsync();

export const unstable_settings = {
  initialRouteName: "index",
};

// Catches a render error and shows it instead of letting it escape: on SDK 58
// an uncaught error deadlocks React Native's scheduler and freezes the app.
export { ErrorBoundary } from "expo-router";

function handleNotificationNavigation(data: Record<string, string>) {
  if (data?.href) {
    router.push(data.href as never);
  } else if (data?.order_id) {
    router.push(`/order/${data.order_id}` as never);
  } else if (data?.product_id) {
    router.push(`/product/${data.product_id}` as never);
  }
}

function RootLayout() {
  const colorScheme = useColorScheme();

  const [fontsLoaded] = useFonts({
    // Design system v2.1 — Plus Jakarta Sans is the only family.
    PlusJakartaSans_200ExtraLight,
    PlusJakartaSans_300Light,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  // Initialize push notifications on app launch (request permission + get token)
  useEffect(() => {
    initializePushNotifications();
  }, []);

  // Handle notification interactions (foreground, background, quit)
  useEffect(() => {
    // Foreground: when notification arrives while app is open — refresh unread count
    const removeReceived = addNotificationReceivedListener((notification) => {
      console.log("Notification received (foreground):", notification);
      // Refresh unread badge and notification list when a push arrives
      const userId = store.getState().auth.user?.id;
      if (userId) {
        store.dispatch(fetchUnreadCount(userId));
        store.dispatch(fetchNotifications(userId));
      }
    });

    // Background & Quit: when user taps on a notification
    const removeResponse = addNotificationResponseReceivedListener(
      (response) => {
        const data = response.notification.request.content.data as Record<
          string,
          string
        >;
        track(Events.NOTIFICATION_OPENED);
        handleNotificationNavigation(data);
      },
    );

    return () => {
      removeReceived?.();
      removeResponse?.();
    };
  }, []);

  // Check for OTA updates on app launch (production only).
  useEffect(() => {
    if (__DEV__) return;

    async function checkForUpdates() {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          await Updates.reloadAsync();
        }
      } catch (error) {
        // Download failures are non-fatal — app continues with existing bundle
        Sentry.captureException(error);
      }
    }

    checkForUpdates();
  }, []);

  // Start version check once fonts are ready so the modal can render if needed
  const appUpdate = useAppUpdate(fontsLoaded);
  console.log({
    appUpdate,
  });

  if (!fontsLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PostHogProvider
          apiKey={process.env.EXPO_PUBLIC_POSTHOG_API_KEY!}
          options={{ host: process.env.EXPO_PUBLIC_POSTHOG_HOST }}
          // PostHog's built-in screen autocapture reads @react-navigation/native,
          // which expo-router no longer populates on SDK 57. Turn it off and use
          // PostHogScreenTracker, which reads expo-router's own routing state.
          autocapture={{ captureScreens: false }}
        >
          <Provider store={store}>
            <PostHogSync />
            <PostHogScreenTracker />
            <AnalyticsSync />
            <AuthProvider>
              <ToastProvider>
                <NotificationSync />
                <ProfileSync />
                <HomeModeSync />
                <PhoneRequiredGate />
                <SellerReviewGate />
                <TourProvider>
                  <ThemeProvider
                    value={colorScheme === "dark" ? DarkTheme : DefaultTheme}
                  >
                    <StatusBar style="dark" />
                    {/* Unverified stores get a bar on top of every screen:
                      their products are hidden from buyers until verified. */}
                    <StoreVerificationFrame>
                      <Stack
                        screenOptions={{
                          // AnimatedSplash owns the native-splash handoff now,
                          // so screens sit on the app's own ground.
                          contentStyle: { backgroundColor: colors.canvas },
                        }}
                      >
                        <Stack.Screen
                          name="index"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="(auth)"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="(tabs)"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="browse"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="preferences"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="campaign/[slug]"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="profile"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="settings"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="policies"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="modal"
                          options={{ presentation: "modal", title: "Modal" }}
                        />
                        {/* Checkout steps draw their own header (CheckoutFrame). */}
                        <Stack.Screen
                          name="checkout/index"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="checkout/step2"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="checkout/step3"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="checkout/esewa-payment"
                          options={{
                            // Full-screen modal: the eSewa hand-off slides up over checkout.
                            presentation: "fullScreenModal",
                            headerShown: false,
                            gestureEnabled: true,
                          }}
                        />
                        <Stack.Screen
                          name="payment/callback"
                          options={{ headerShown: false }}
                        />
                        {/* Both draw their own header via ScreenLayout. */}
                        <Stack.Screen
                          name="store/[id]"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="order/custom-order"
                          options={{ headerShown: false }}
                        />
                        {/* Draws its own header via SettingsPage. */}
                        <Stack.Screen
                          name="thriftcoin/history"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="thriftcoin/buy"
                          options={{
                            presentation: "fullScreenModal",
                            headerShown: false,
                            gestureEnabled: true,
                          }}
                        />
                        <Stack.Screen
                          name="sold-item/[id]"
                          options={{ headerShown: false }}
                        />
                        {/* Posting a reel: full-screen modal over the profile,
                          with the swipe-down gesture off so an upload in
                          progress can't be dismissed by accident. */}
                        <Stack.Screen
                          name="reel/new"
                          options={{
                            presentation: "fullScreenModal",
                            headerShown: false,
                            gestureEnabled: false,
                          }}
                        />
                        {/* The player draws its own overlay on an ink ground. */}
                        <Stack.Screen
                          name="reel/[id]/index"
                          options={{
                            headerShown: false,
                            contentStyle: { backgroundColor: colors.ink },
                          }}
                        />
                        <Stack.Screen
                          name="reel/[id]/details"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="reel/[id]/edit"
                          options={{ headerShown: false }}
                        />
                        {/* Static, so it wins over reel/[id]. */}
                        <Stack.Screen
                          name="reel/studio"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="follows/[id]"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="product/[id]"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="edit-product/[id]"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="order/[id]"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="notifications"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="my-orders"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="offer-code"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="referral-code"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="founder-circle"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="earnings"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="performance"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="buyer-requests"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="purchase/[id]"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="refund/[id]"
                          options={{ headerShown: false }}
                        />
                        {/* Make an offer: the inbox and one negotiation. */}
                        <Stack.Screen
                          name="offers/index"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="offers/[id]"
                          options={{ headerShown: false }}
                        />
                        <Stack.Screen
                          name="open-store"
                          options={{ headerShown: false }}
                        />
                      </Stack>
                    </StoreVerificationFrame>
                    <ForceUpdateModal
                      visible={appUpdate.isVisible}
                      currentVersion={appUpdate.currentVersion}
                      latestVersion={appUpdate.latestVersion}
                      onUpdate={appUpdate.openStore}
                    />
                  </ThemeProvider>
                  <TourOverlay />
                  <OfflineBanner />
                  {/* Launch splash, over everything; unmounts after its exit. */}
                  <AnimatedSplash />
                </TourProvider>
              </ToastProvider>
            </AuthProvider>
          </Provider>
        </PostHogProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Sentry.wrap installs touch/navigation instrumentation and an error boundary
 * that feed a client we deliberately never initialise in development, so there
 * it is pure overhead — hand the component back untouched instead.
 */
export default __DEV__ ? RootLayout : Sentry.wrap(RootLayout);
