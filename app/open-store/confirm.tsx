import { InfoBox } from "@/components/atoms/InfoBox";
import {
  ChevronRightIcon,
  HangerIcon,
  StorefrontFillIcon,
} from "@/components/icons";
import { BrandHeaderLayout } from "@/components/layouts";
import { SwitchToClosetSheet } from "@/components/open-store";
import { Typography } from "@/components/ui/Typography/Typography";
import { openStoreRoute } from "@/constants/open-store";
import { alpha, colors, fonts } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useSwitchToCloset } from "@/hooks/useSwitchToCloset";
import { Events, track } from "@/lib/analytics/events";
import { confirmStoreAccount, resumeOpenStoreRoute } from "@/lib/open-store";
import { fetchUserProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

const HERO_TITLE = {
  fontSize: 30,
  lineHeight: 36,
  fontFamily: fonts.extrabold,
} as const;

const ICON_WELL = 48;

/**
 * "Do you run a store?" — asked once of every store account created before
 * migration 050, before anything else in the app.
 *
 * The legacy signup offered "store" as a role anyone could pick, so plenty of
 * store accounts are really one person selling their own clothes. A store now
 * owes a location, payout details and verification before buyers see its
 * products; a person selling their wardrobe owes none of that and belongs in a
 * closet. This screen is where each account says which it is:
 *
 *   • Yes → whatever the new store signup collects that they're missing
 *     (presence → payout → verification, in complete mode), else the dashboard.
 *   • No  → confirm sheet → the account becomes a closet, keeping everything.
 *
 * Also the way BACK for a store that picked "Yes" by mistake: the first
 * setup step (presence) returns here, and Store Settings offers the same
 * switch once setup is done.
 *
 * No back button: it is the launch resume target, so there's nothing behind
 * it. Sign out is the way out for someone on the wrong account.
 */
export default function OpenStoreConfirmScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { signOut } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);

  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const closet = useSwitchToCloset(
    useCallback(() => router.replace("/(tabs)/home"), [router]),
  );
  const busy = confirming || closet.switching;

  const storeName =
    profile?.seller_data?.store_name || profile?.name || "your account";

  const handleStore = async () => {
    if (!profile || busy) return;
    setConfirming(true);
    setError(null);

    const result = await confirmStoreAccount(profile.id);
    if (!result.success) {
      setError(result.error ?? null);
      setConfirming(false);
      return;
    }
    await dispatch(fetchUserProfile(profile.id));

    // Everything the store still owes, first gap first. A store with nothing
    // missing still sees the verification step unless it's already in hand.
    const missing = resumeOpenStoreRoute({
      ...profile,
      store_confirmed_at: new Date().toISOString(),
    });
    const needsVerification =
      !profile.is_verified &&
      profile.verification_status !== "pending" &&
      profile.verification_status !== "approved";
    const next =
      missing ?? (needsVerification ? "/open-store/verification" : null);

    setConfirming(false);
    router.replace((next ? openStoreRoute(next, true) : "/(tabs)/home") as any);
  };

  const handleSignOut = async () => {
    await signOut();
    track(Events.LOGOUT);
    router.replace("/(auth)/welcome");
  };

  return (
    <BrandHeaderLayout
      logoSize="sm"
      showBackButton={false}
      contentStyle={{ paddingHorizontal: 0 }}
    >
      <View className="flex-1 px-hero pt-6">
        <Typography variation="display" className="text-ink" style={HERO_TITLE}>
          Do you run a store?
        </Typography>
        <Typography variation="body" className="text-ink-soft mt-2">
          {`${storeName} is set up as a store. Stores are businesses: they need a location, payout details and verification before buyers see their products. Tell us which fits you.`}
        </Typography>

        {error ? (
          <View className="mt-5">
            <InfoBox type="error" message={error} />
          </View>
        ) : null}

        <View className="mt-8 gap-4">
          <ChoiceCard
            icon={
              <StorefrontFillIcon width={24} height={24} color={colors.ink} />
            }
            title="Yes, I run a store"
            body="A shop or business selling many pieces. Next, add your store's location and details, then get verified."
            loading={confirming}
            disabled={busy}
            onPress={handleStore}
            testID="open-store-confirm-store"
          />
          <ChoiceCard
            icon={<HangerIcon width={24} height={24} color={colors.ink} />}
            title="No, I sell my own clothes"
            body="Switch to a Closet, made for individuals. Your listings, orders and followers come with you."
            loading={closet.switching && !closet.open}
            disabled={busy}
            onPress={closet.openSheet}
            testID="open-store-confirm-closet"
          />
        </View>

        <Pressable
          onPress={handleSignOut}
          disabled={busy}
          accessibilityRole="button"
          className="self-center mt-8 mb-2"
          testID="open-store-confirm-sign-out"
        >
          <Typography variation="body" className="text-ink-faint">
            Not your account?{" "}
            <Typography variation="body" className="text-caramel font-sans-bold">
              Sign out
            </Typography>
          </Typography>
        </Pressable>
      </View>

      <SwitchToClosetSheet
        visible={closet.open}
        switching={closet.switching}
        error={closet.error}
        onConfirm={closet.confirm}
        onClose={closet.closeSheet}
      />
    </BrandHeaderLayout>
  );
}

interface ChoiceCardProps {
  icon: React.ReactNode;
  title: string;
  body: string;
  loading: boolean;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}

function ChoiceCard({
  icon,
  title,
  body,
  loading,
  disabled,
  onPress,
  testID,
}: ChoiceCardProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={body}
      className="flex-row items-center rounded-2xl bg-white border-[1.5px] border-line-strong px-4 py-5 active:opacity-80"
      testID={testID}
    >
      <View
        className="items-center justify-center"
        style={{
          width: ICON_WELL,
          height: ICON_WELL,
          borderRadius: ICON_WELL / 2,
          backgroundColor: alpha(colors.amber, 0.16),
        }}
      >
        {icon}
      </View>
      <View className="flex-1 mx-4">
        <Typography variation="h5" className="text-ink">
          {title}
        </Typography>
        <Typography variation="body-sm" className="text-ink-soft mt-1">
          {body}
        </Typography>
      </View>
      {loading ? (
        <ActivityIndicator color={colors.ink} />
      ) : (
        <ChevronRightIcon width={8} height={12} color={colors.inkFaint} />
      )}
    </Pressable>
  );
}
