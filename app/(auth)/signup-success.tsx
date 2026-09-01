import { BagIcon, PartyIcon, ThreeStarsIcon } from "@/components/icons";
import ShopIcon from "@/components/icons/ShopIcon";
import { Button } from "@/components/ui/Button/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { useTour } from "@/contexts/TourContext";
import { FeatureFlags, useFeatureFlagRaw } from "@/lib/feature-flags";
import { useAppSelector } from "@/store/hooks";
import { CommonActions, useNavigation } from "@react-navigation/native";
import React from "react";
import { ScrollView, View } from "react-native";
import { colors } from "@/constants/tokens";

export default function SignupSuccessScreen() {
  const navigation = useNavigation();
  const { startTour } = useTour();
  const referralFlag = useFeatureFlagRaw(FeatureFlags.REFERRAL_CODE);
  const referralCode = useAppSelector(
    (state) => state.signup.formData.referralCode,
  );
  // Only show the referral bonus when the feature is on AND a code was actually
  // applied. Closet/flag-off signups never see it.
  const showReferralBonus = referralFlag === true && !!referralCode?.trim();

  const handleGoToDashboard = async () => {
    await startTour();
    navigation.dispatch(
      CommonActions.reset({ index: 0, routes: [{ name: "(tabs)" }] }),
    );
  };

  const handleAddFirstProduct = async () => {
    await startTour();
    navigation.dispatch(
      CommonActions.reset({
        index: 0,
        routes: [
          {
            name: "(tabs)",
            state: { index: 2, routes: [{ name: "home" }, { name: "orders" }, { name: "product" }] },
          },
        ],
      }),
    );
  };

  return (
    <View className="flex-1 bg-white">
      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ flexGrow: 1 }}
      >
        <View className="flex-1 justify-center">
          <View className="px-4 py-6 gap-8 items-center justify-center">
            {/* Icon Circle - Shop Icon with Decorative Icons Below */}
            <View className="w-72 h-72 items-center border-6 border-slate-200 bg-tanwash rounded-full justify-center p-4">
              {/* Large Shop Icon Circle */}
              <View className="w-64 h-64 items-center justify-center bg-tanwash rounded-full p-6">
                <View className="">
                  <ShopIcon color={colors.ink} />
                </View>

                {/* Decorative Icons Below */}
                <View className="flex-row items-center justify-center gap-2">
                  <PartyIcon color={colors.amber} />
                  <BagIcon color={colors.amber} />
                  <ThreeStarsIcon color={colors.amber} />
                </View>
              </View>
            </View>

            {/* Referral Bonus Badge — only when a referral code was applied */}
            {showReferralBonus && (
              <View className="flex-row items-center justify-center px-6 border border-brand-tan py-3 bg-brand-surface rounded-full mx-4 gap-2">
                <ThreeStarsIcon width={20} height={20} color={colors.amber} />
                <Typography
                  variation="body-sm"
                  className="text-brand-tan text-center font-sans-bold"
                >
                  REFERRAL BONUS APPLIED: +50 POINTS
                </Typography>
              </View>
            )}

            {/* Welcome Message */}
            <View className="mx-6">
              <Typography
                variation="h1"
                className="text-center mb-4 font-sans-extrabold text-slate-800"
              >
                Welcome to the Verse!
              </Typography>
              <Typography
                variation="h5"
                className="text-center text-slate-600 leading-loose tracking-wide px-10 font-sans-medium"
              >
                Your store is ready. Start listing your items and reach thrift
                lovers across Nepal.
              </Typography>
            </View>
          </View>

          {/* Action Buttons */}
          <View className="px-6 py-6 gap-8">
            {/* Go to Dashboard Button */}
            <Button
              label="Go to Dashboard"
              variant="primary"
              onPress={handleGoToDashboard}
              fullWidth={true}
            />

            {/* Add Your First Product Button */}
            <Button
              label="Add Your First Product"
              variant="accent"
              onPress={handleAddFirstProduct}
              fullWidth={true}
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
