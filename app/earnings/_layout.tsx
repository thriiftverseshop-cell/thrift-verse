import { Stack } from "expo-router";

/** Screens under Earnings: the store's transaction list and request detail, and the closet's withdrawal detail. */
export default function EarningsLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: "slide_from_right",
      }}
    >
      <Stack.Screen name="all-transactions" options={{ headerShown: false }} />
      <Stack.Screen name="payment/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="payout/[id]" options={{ headerShown: false }} />
    </Stack>
  );
}
