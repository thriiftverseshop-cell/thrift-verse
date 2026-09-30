import { colors } from "@/constants/tokens";
import { Stack } from "expo-router";
import React from "react";

/**
 * Open Store — signup for `seller_type: "store"` accounts.
 *
 * Separate from the closet wizard in `app/(auth)`: a store owner signs up as a
 * store from the first screen rather than creating a closet and upgrading later.
 * White ground throughout (BrandHeaderLayout paints white), so the stack's
 * content style matches to avoid a canvas flash between steps.
 */
export default function OpenStoreLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.white },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="create" />
      {/* Swiping back off the OTP screen would land on a create form whose
          account already exists in Supabase; the Edit link handles that path. */}
      <Stack.Screen name="verify" options={{ gestureEnabled: false }} />
      {/* "Do you run a store?" — asked once of every store account created
          before migration 050. It's the resume target on launch, so there
          is nothing behind it to swipe back to. */}
      <Stack.Screen name="confirm" options={{ gestureEnabled: false }} />
      <Stack.Screen name="presence" />
      <Stack.Screen name="payout" />
      <Stack.Screen name="verification" />
      {/* Committed — swiping back would offer to re-open a store already open. */}
      <Stack.Screen name="success" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
