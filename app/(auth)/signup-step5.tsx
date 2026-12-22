import { InfoBox } from "@/components/atoms/InfoBox";
import { ForwardIcon } from "@/components/icons";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { EsewaPaymentFields } from "@/components/payment/EsewaPaymentFields";
import { Button } from "@/components/ui/Button/Button";
import { Stepper } from "@/components/ui/Stepper/Stepper";
import { Typography } from "@/components/ui/Typography/Typography";
import { useOnboardingBack } from "@/hooks/useOnboardingBack";
import { useSignupFormRestore } from "@/hooks/useSignupFormRestore";
import { Events, track } from "@/lib/analytics/events";
import { finishOnboarding } from "@/lib/analytics/onboarding";
import { previousOnboardingRoute } from "@/lib/onboarding";
import { FeatureFlags, useFeatureFlagRaw } from "@/lib/feature-flags";
import { uploadPaymentQRImage } from "@/lib/storage-helpers";
import { supabase } from "@/lib/supabase";
import { fetchUserProfile, setPaymentData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, ScrollView, View } from "react-native";
import * as yup from "yup";
import { colors } from "@/constants/tokens";

// Validation schema for step 5
const step5Schema = yup.object({
  paymentUsername: yup
    .string()
    .trim()
    .min(3, "eSewa ID must be at least 3 characters")
    .max(100, "eSewa ID must be less than 100 characters")
    .required("eSewa ID/Username is required"),
  paymentQRImage: yup.string().optional(), // Optional - user might already have one stored
});

type Step5FormData = {
  paymentUsername: string;
  paymentQRImage?: string;
};

export default function SignupStep5Screen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const signupState = useAppSelector((state) => state.signup);
  const referralFlag = useFeatureFlagRaw(FeatureFlags.REFERRAL_CODE);

  // Deferred seller-setup flow (closet user from the Add Product gate). Payment
  // is mandatory to sell, so Skip is hidden and we return to the product screen.
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isSellerSetup = mode === "seller-setup";

  const handleBack = () => {
    if (isSellerSetup) {
      router.push("/(auth)/signup-step4?mode=seller-setup");
    } else {
      // Wizard: resume-safe explicit route to the previous step.
      router.replace(previousOnboardingRoute(5));
    }
  };
  useOnboardingBack(handleBack);

  // QR code image state
  const [qrImage, setQrImage] = useState<string | null>(
    signupState.paymentData.paymentQRImage || null,
  );

  const [loading, setLoading] = useState(false);
  const [isSkipping, setIsSkipping] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Form setup with React Hook Form
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<Step5FormData>({
    resolver: yupResolver(step5Schema as any),
    mode: "onBlur",
    defaultValues: {
      paymentUsername: signupState.paymentData.paymentUsername || "",
      paymentQRImage: signupState.paymentData.paymentQRImage || "",
    },
  });

  // Restore form data from Redux when navigating back
  useSignupFormRestore(setValue, signupState.paymentData as any, "Step 5");

  const onSubmit = async (data: Step5FormData) => {
    setLoading(true);
    setGeneralError(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setGeneralError("User not found. Please sign in again.");
        setLoading(false);
        return;
      }

      // Check if QR image is new (file URI) vs stored URL
      const isNewQRImage = qrImage && !qrImage.startsWith("http");

      // Upload QR image ONLY if it's a new file (not a stored URL)
      let qrImagePath: string | null = null;
      if (isNewQRImage) {
        const {
          success,
          url,
          error: uploadError,
        } = await uploadPaymentQRImage(user.id, qrImage);
        if (success && url) {
          qrImagePath = url;
        } else {
          console.error("Failed to upload QR image:", uploadError);
          track(Events.UPLOAD_FAILED);
          setGeneralError("Failed to upload QR code image. Please try again.");
          setLoading(false);
          return;
        }
      } else if (!qrImage) {
        // No QR image at all
        setGeneralError("Please upload an eSewa QR code image");
        setLoading(false);
        return;
      }

      // Update profile with payment data only if changed.
      // If the referral code flag is definitively OFF, complete signup here
      // and skip step 6 entirely (signup_step 6 = referral step done, auth_completed = true).
      const referralStepEnabled = referralFlag === true;
      // Reaching the submit path means payment details are provided, so seller
      // onboarding is complete — the user can list products + get a store URL.
      // In the deferred flow the account is already complete; only flip the
      // seller flag (never touch signup_step / auth_completed).
      const updatePayload: Record<string, any> = isSellerSetup
        ? { seller_onboarding_completed: true }
        : {
            signup_step: referralStepEnabled ? 5 : 6,
            ...(referralStepEnabled ? {} : { auth_completed: true }),
            seller_onboarding_completed: true,
          };

      const newPaymentUsername = data.paymentUsername.trim();
      const oldPaymentUsername = signupState.paymentData.paymentUsername;
      if (newPaymentUsername !== oldPaymentUsername) {
        updatePayload.payment_username = newPaymentUsername;
      }

      // Only update QR image if a new one was uploaded
      if (qrImagePath) {
        updatePayload.payment_qr_image = qrImagePath;
      }

      const { error } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", user.id);

      if (error) {
        console.error("Failed to save payment data:", error);
        setGeneralError(
          "Failed to save payment information. Please try again.",
        );
        setLoading(false);
        return;
      }

      dispatch(
        setPaymentData({
          paymentUsername: data.paymentUsername.trim(),
          paymentQRImage: qrImagePath || qrImage,
        }),
      );

      track(Events.PAYMENT_METHOD_SAVED);
      // Seller setup reuses this screen after signup; only signup counts.
      if (!isSellerSetup) track(Events.SIGNUP_PAYMENT_DONE);
      if (isSellerSetup) {
        void finishOnboarding("seller").then((seconds) =>
          track(Events.SELLER_SETUP_COMPLETED, { seller_type: "closet", duration_sec: seconds }),
        );
        // Refresh so the Add Product gate sees seller_onboarding_completed=true.
        await dispatch(fetchUserProfile(user.id));
        router.replace("/(tabs)/product");
      } else if (referralStepEnabled) {
        router.push("/(auth)/signup-step6");
      } else {
        router.replace("/(auth)/signup-success");
      }
    } catch (error) {
      console.error("Error in signup-step5:", error);
      setGeneralError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleQRImagePick = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      setGeneralError("Permission to access media library is required");
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const imageUri = result.assets[0].uri;
      setQrImage(imageUri);
      // Update form field to clear validation error
      setValue("paymentQRImage", imageUri);
    }
  };

  const handleSkip = async () => {
    setIsSkipping(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setGeneralError("User not found. Please sign in again.");
        setIsSkipping(false);
        return;
      }

      const referralStepEnabled = referralFlag === true;
      await supabase
        .from("profiles")
        .update({
          signup_step: referralStepEnabled ? 5 : 6,
          ...(referralStepEnabled ? {} : { auth_completed: true }),
        })
        .eq("id", user.id);

      track(Events.SIGNUP_PAYMENT_SKIPPED);
      if (referralStepEnabled) {
        router.push("/(auth)/signup-step6");
      } else {
        router.replace("/(auth)/signup-success");
      }
    } catch (error) {
      console.error("Error skipping step 5:", error);
      setGeneralError("An unexpected error occurred. Please try again.");
    } finally {
      setIsSkipping(false);
    }
  };

  return (
    <AuthScreenLayout
      showHeader
      headerTitle="Payment Setup"
      onBack={handleBack}
    >
      {isSellerSetup ? (
        <Stepper title="Payout Info" currentStep={2} totalSteps={2} />
      ) : (
        <Stepper
          title="Payout Info"
          currentStep={5}
          totalSteps={referralFlag === true ? 6 : 5}
        />
      )}

      <View className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="px-6 pt-4 pb-8">
            {/* Header */}
            <View className="mb-6">
              <Typography variation="h1" className="text-center py-2">
                Get Paid Easily
              </Typography>
              <Typography
                variation="body"
                className="text-slate-500 text-center"
              >
                Link your eSewa account to receive earnings from your sales.
              </Typography>
            </View>

            {/* General Error */}
            {generalError && <InfoBox type="error" message={generalError} />}

            {/* eSewa Fields */}
            <View className="mb-6">
              <EsewaPaymentFields
                control={control}
                esewaIdFieldName="paymentUsername"
                qrImage={qrImage}
                onPickQRImage={handleQRImagePick}
                qrError={errors.paymentQRImage?.message}
              />
            </View>

            <InfoBox
              type="warning"
              message={
                "Your eSewa details are used only to process your withdrawals.Make sure your QR code is clear and up to date."
              }
            />
          </View>

          {/* Bottom Buttons */}
          <View className="mt-auto px-6 py-6 flex-row gap-3">
            {/* Skip Button — hidden in deferred setup (payment is required to sell) */}
            {!isSellerSetup && (
              <Pressable
                onPress={handleSkip}
                disabled={loading || isSkipping}
                className=""
              >
                <Typography
                  variation="body"
                  className="text-center text-slate-600 font-sans-bold text-xl px-10 py-4"
                >
                  Skip
                </Typography>
              </Pressable>
            )}

            {/* Complete Signup Button */}
            <View className="flex-1">
              <Button
                label="Next"
                variant="primary"
                onPress={handleSubmit(onSubmit)}
                isLoading={loading}
                disabled={loading || isSkipping}
                fullWidth
                iconPosition="right"
                icon={<ForwardIcon width={20} height={20} color={colors.white} />}
              />
            </View>
          </View>
        </ScrollView>
      </View>
    </AuthScreenLayout>
  );
}
