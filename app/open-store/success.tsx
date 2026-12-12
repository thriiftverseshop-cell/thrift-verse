import { PlusIcon, StorefrontFillIcon } from "@/components/icons";
import { BrandHeaderLayout } from "@/components/layouts";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { alpha, colors, fonts } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import { finishOnboarding } from "@/lib/analytics/onboarding";
import { useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect } from "react";
import { View } from "react-native";

const HERO_TITLE = {
  fontSize: 30,
  lineHeight: 38,
  fontFamily: fonts.extrabold,
} as const;

const SEAL = 132;
const SEAL_INNER = 108;

/**
 * Open Store — done.
 *
 * No back button and no step counter: the flow behind this screen is committed,
 * and there is nothing left to count. The two actions are the only two things
 * a brand-new store can usefully do, in the order that matters — an empty
 * storefront is worth nothing until it has a product in it, so sharing the link
 * waits for the dashboard.
 */
export default function OpenStoreSuccessScreen() {
  const router = useRouter();
  const profile = useAppSelector((state) => state.profile.profile);

  // Only the end of a new store's setup lands here (verification.tsx).
  useEffect(() => {
    void finishOnboarding("seller").then((seconds) =>
      track(Events.STORE_OPEN_COMPLETED, { seller_type: "store", duration_sec: seconds }),
    );
    track(Events.USER_ROLE_SELECTED, { role: "seller", account_type: "store", source: "open_store" });
  }, []);

  const username = profile?.store_username ?? "";
  const storeName =
    profile?.seller_data?.store_name || profile?.name || "Your store";

  return (
    <BrandHeaderLayout
      logoSize="sm"
      showBackButton={false}
      wordmark={false}
      contentStyle={{ paddingHorizontal: 0 }}
    >
      <View className="flex-1 px-hero items-center justify-center">
        {/* Dashed ring — a storefront that has just opened, not a tick. The
            store existing is the news; nothing has been "completed" yet. */}
        <View
          className="items-center justify-center"
          style={{
            width: SEAL,
            height: SEAL,
            borderRadius: SEAL / 2,
            borderWidth: 1.5,
            borderStyle: "dashed",
            borderColor: alpha(colors.amber, 0.55),
          }}
        >
          <View
            className="items-center justify-center bg-canvas"
            style={{
              width: SEAL_INNER,
              height: SEAL_INNER,
              borderRadius: SEAL_INNER / 2,
            }}
          >
            <StorefrontFillIcon width={44} height={44} color={colors.ink} />
          </View>
        </View>

        <Typography
          variation="display"
          className="text-ink text-center mt-8"
          style={HERO_TITLE}
        >
          {storeName} is live
        </Typography>
        <Typography
          variation="display"
          className="text-caramel text-center"
          style={HERO_TITLE}
        >
          @{username}
        </Typography>

        <Typography
          variation="body"
          className="text-ink-soft text-center mt-4"
        >
          {profile?.is_verified
            ? "Your storefront is public. An empty store doesn't sell — add your first piece now."
            : "Buyers see your products once your store is verified. Add your first pieces now so they go live the moment it is."}
        </Typography>
      </View>

      <View className="px-hero pb-2 gap-3">
        <Button
          label="Add your first product"
          size="hero"
          icon={<PlusIcon width={20} height={20} color={colors.white} />}
          iconPosition="right"
          onPress={() => router.replace("/(tabs)/product")}
          testID="open-store-add-first-product"
        />
        <Button
          label="Go to dashboard"
          variant="secondary"
          size="hero"
          className="flex-row items-center justify-center rounded-full h-control-hero bg-white border-[1.5px] border-line-strong active:opacity-80"
          textClassName="text-ink font-sans-medium"
          onPress={() => router.replace("/(tabs)/home")}
          testID="open-store-go-dashboard"
        />
        <Typography
          variation="body-sm"
          className="text-ink-faint text-center font-sans-regular mt-2"
        >
          Share your store link from the dashboard any time
        </Typography>
      </View>
    </BrandHeaderLayout>
  );
}
