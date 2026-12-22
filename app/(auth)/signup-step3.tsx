import { SellerTypeCard } from "@/components/atoms/SellerTypeCard";
import HangerIcon from "@/components/icons/ClosetIcon";
import ForwardIcon from "@/components/icons/ForwardIcon";
import ShopIcon from "@/components/icons/StoreIcon";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { Button } from "@/components/ui/Button";
import { Stepper } from "@/components/ui/Stepper/Stepper";
import { Typography } from "@/components/ui/Typography/Typography";
import { useOnboardingBack } from "@/hooks/useOnboardingBack";
import { Events, track } from "@/lib/analytics/events";
import { FeatureFlags, useFeatureFlagRaw } from "@/lib/feature-flags";
import { previousOnboardingRoute } from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";
import { fetchUserProfile, setFormData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, ScrollView, View } from "react-native";
import { colors } from "@/constants/tokens";

export default function SignupStep3Screen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const signupState = useAppSelector((state) => state.signup);
  const referralFlag = useFeatureFlagRaw(FeatureFlags.REFERRAL_CODE);

  // Default to "closet" (Buy & Sell Personal Items) — the path most users want and
  // the lowest-friction start. Respects a previously chosen type on resume.
  const [selectedType, setSelectedType] = useState<"store" | "closet" | "">(
    signupState.formData.sellerType || "closet",
  );
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Step 3 is the first POST-verification step — going "back" to the OTP screen is
  // nonsensical (the email is already confirmed). So back exits onboarding to the
  // marketplace. Progress is persisted server-side (profiles.signup_step), so the
  // resolver resumes the user right here on their next launch. Confirm first so an
  // accidental back-press doesn't drop them out of setup.
  const handleBack = () => {
    Alert.alert(
      "Exit setup?",
      "You can finish setting up your account any time — we'll pick up where you left off.",
      [
        { text: "Keep setting up", style: "cancel" },
        {
          text: "Exit",
          style: "destructive",
          onPress: () => router.replace(previousOnboardingRoute(3)),
        },
      ],
    );
  };
  useOnboardingBack(handleBack);

  const handleContinue = async () => {
    if (!selectedType) {
      setErrorMessage("Please select a seller type to continue");
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setErrorMessage("User not found. Please sign in again.");
        setLoading(false);
        return;
      }

      const referralEnabled = referralFlag === true;

      // Role-aware completion:
      //  - store  → continue the full seller wizard (step 4 onward).
      //  - closet → this IS the buyer path; account onboarding is DONE here.
      //             Seller details are deferred until they first try to list.
      //             If the referral step is on, do it; otherwise finish now.
      const isCloset = selectedType === "closet";
      const completeClosetNow = isCloset && !referralEnabled;

      const updatePayload: Record<string, any> = {
        seller_type: selectedType,
        // For a closet user finishing now, mark account onboarding complete and
        // park signup_step at 6 (the "done" cursor). seller_onboarding_completed
        // stays false — they gate into seller setup when they list.
        ...(completeClosetNow
          ? { signup_step: 6, auth_completed: true }
          : { signup_step: 3 }),
      };

      const { error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", user.id);

      if (error) {
        console.error("Failed to save seller type:", error);
        setErrorMessage("Failed to save seller type. Please try again.");
        setLoading(false);
        return;
      }

      dispatch(setFormData({ sellerType: selectedType }));
      track(Events.SIGNUP_ACCOUNT_TYPE_CHOSEN, { account_type: selectedType });

      if (isCloset) {
        // Refresh the profile so routing + home view reflect the new state.
        await dispatch(fetchUserProfile(user.id));
        if (completeClosetNow) {
          router.replace("/(auth)/signup-success");
        } else {
          // Referral step still applies before finishing.
          router.push("/(auth)/signup-step6");
        }
      } else {
        // Store: keep the full flow.
        router.push("/(auth)/signup-step4");
      }
    } catch (error) {
      console.error("Error in signup-step3:", error);
      setErrorMessage("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <AuthScreenLayout
      showHeader
      headerTitle="Seller Type"
      showScrollView={false}
      onBack={handleBack}
    >
      <Stepper
        title="Seller Type"
        currentStep={3}
        totalSteps={referralFlag === true ? 6 : 5}
      />

      <View className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="px-6">
            <View className="mb-8">
              <Typography variation="h1" className="text-center py-4">
                How will you use Thriftverse?
              </Typography>
              <Typography
                variation="body"
                className="text-slate-500 text-center"
              >
                Pick what fits you. You can always start selling later.
              </Typography>
            </View>

            {/* Seller Type Options — radio-style selectable form */}
            <View
              className="mb-8 gap-3"
              accessibilityRole="radiogroup"
            >
              <SellerTypeCard
                isSelected={selectedType === "closet"}
                onPress={() => {
                  setSelectedType("closet");
                  setErrorMessage(null);
                }}
                icon={<HangerIcon width={24} height={24} color={colors.ink} />}
                title="Buy & Sell Personal Items"
                description="Browse and buy freely. Sell your own pre-loved pieces whenever you like — set up selling later in seconds."
              />

              <SellerTypeCard
                isSelected={selectedType === "store"}
                onPress={() => {
                  setSelectedType("store");
                  setErrorMessage(null);
                }}
                icon={<ShopIcon width={24} height={24} color={colors.ink} />}
                title="Own Your Store"
                description="For professional sellers and curators running a dedicated storefront with a wide variety of items."
              />
            </View>

            {/* Error Message */}
            {errorMessage && (
              <View className="mb-6 p-4 bg-red-50 rounded-lg border border-red-200">
                <Typography variation="body-sm" className="text-red-600">
                  {errorMessage}
                </Typography>
              </View>
            )}
          </View>

          {/* Continue — last in the scroll, sunk to the bottom of a short form */}
          <View className="mt-auto px-6 py-6">
            <Button
              label="Continue"
              variant="primary"
              onPress={handleContinue}
              isLoading={loading}
              disabled={loading || !selectedType}
              fullWidth
              iconPosition="right"
              icon={<ForwardIcon width={20} height={20} color={colors.white} />}
            />
          </View>
        </ScrollView>
      </View>
    </AuthScreenLayout>
  );
}
