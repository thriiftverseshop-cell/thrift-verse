import { RHFInput } from "@/components/forms/ReactHookForm";
import { QRCodeIcon } from "@/components/icons";
import { OpenStoreStepLayout, OpenStoreUploadRow } from "@/components/open-store";
import { Typography } from "@/components/ui/Typography/Typography";
import { openStoreRoute, OPEN_STORE_COMPLETE_MODE } from "@/constants/open-store";
import { colors } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import { FeatureFlags, useFeatureFlag } from "@/lib/feature-flags";
import { pickImage } from "@/lib/image-picker-helpers";
import { saveOpenStoreStep } from "@/lib/open-store";
import { uploadPaymentQRImage } from "@/lib/storage-helpers";
import {
  OpenStorePayoutForm,
  openStorePayoutSchema,
} from "@/lib/validations/open-store";
import { fetchUserProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable } from "react-native";

/**
 * Open Store — step 4/5: payouts, and the point the store becomes sellable.
 *
 * `seller_onboarding_completed` flips here and nowhere else. Verification (step
 * 5) is optional and must not gate listing, so this is the last REQUIRED screen
 * — a user who skips the badge still leaves with a working store.
 */
export default function OpenStorePayoutScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const completing = mode === OPEN_STORE_COMPLETE_MODE;
  const showReferral = useFeatureFlag(FeatureFlags.REFERRAL_CODE);

  // A fresh pick wins; until then show the saved QR, which may arrive after
  // mount when this screen is a launch-time resume.
  const [pickedQr, setPickedQr] = useState<string | null>(null);
  const qrImage = pickedQr ?? profile?.payment_qr_image ?? null;
  const [qrError, setQrError] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit, reset, formState } =
    useForm<OpenStorePayoutForm>({
      resolver: yupResolver(openStorePayoutSchema),
      mode: "onBlur",
      defaultValues: { paymentUsername: profile?.payment_username || "" },
    });

  // A launch-time resume can mount this before the profile reaches Redux;
  // fill in what's saved once it arrives, without overwriting fresh input.
  const profileId = profile?.id;
  useEffect(() => {
    if (!profileId) return;
    if (!formState.isDirty) {
      reset({ paymentUsername: profile?.payment_username || "" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  const handlePickQR = async () => {
    const result = await pickImage({ aspectRatio: [1, 1] });
    if (result.error) {
      setQrError(result.error);
      return;
    }
    if (result.uri) {
      setPickedQr(result.uri);
      setQrError(undefined);
    }
  };

  const onSubmit = async (data: OpenStorePayoutForm) => {
    if (!profile) {
      setError("We couldn't load your store. Please sign in again.");
      return;
    }

    // The QR lives outside the form (the picker owns it), so it is checked here
    // rather than by the resolver.
    if (!qrImage) {
      setQrError("Upload your eSewa QR code so we can pay you out");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // A stored image is already an https URL — only a fresh local file URI
      // needs uploading, so revisiting this step doesn't re-upload the same QR.
      let qrUrl = qrImage;
      if (!qrImage.startsWith("http")) {
        const upload = await uploadPaymentQRImage(profile.id, qrImage);
        if (!upload.success || !upload.url) {
          console.error("Failed to upload QR image:", upload.error);
          track(Events.UPLOAD_FAILED);
          setError("We couldn't upload your QR code. Please try again.");
          setLoading(false);
          return;
        }
        qrUrl = upload.url;
      }

      const result = await saveOpenStoreStep(profile.id, {
        payment_username: data.paymentUsername.trim(),
        payment_qr_image: qrUrl,
        seller_onboarding_completed: true,
      });

      if (!result.success) {
        setError(result.error ?? null);
        setLoading(false);
        return;
      }

      // Refresh before leaving — the listing gates read
      // seller_onboarding_completed straight off the profile in Redux.
      await dispatch(fetchUserProfile(profile.id));
      track(Events.PAYMENT_METHOD_SAVED);
      // An existing store finishing its setup isn't opening a store.
      if (!completing) track("store_open_step_payout");
      router.push(openStoreRoute("/open-store/verification", completing) as any);
    } catch (err) {
      console.error("Error in open-store payout step:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <OpenStoreStepLayout
      step={4}
      showCounter={!completing}
      eyebrow={completing ? "Finish setting up your store" : undefined}
      title="Where should we send your money?"
      subtitle="Earnings go to your eSewa after each completed order."
      // With no history (a relaunch resumed here) fall back to the store /
      // closet fork: the account exists, so the intro would just bounce here.
      onBack={() =>
        router.canGoBack()
          ? router.back()
          : router.replace("/open-store/confirm")
      }
      onContinue={handleSubmit(onSubmit)}
      loading={loading}
      error={error}
      below={
        showReferral ? (
          <Pressable
            onPress={() => router.push("/settings/referral-code")}
            accessibilityRole="link"
            testID="open-store-referral-code"
          >
            <Typography variation="body" className="text-caramel font-sans-bold">
              Have a referral code?
            </Typography>
          </Pressable>
        ) : undefined
      }
      footnote="You can change payout details any time in Store settings."
    >
      <RHFInput
        control={control}
        name="paymentUsername"
        label="eSewa ID"
        placeholder="9841052210"
        keyboardType="phone-pad"
        autoCapitalize="none"
        autoCorrect={false}
      />

      <OpenStoreUploadRow
        label="eSewa QR code"
        title="Upload QR image"
        hint="PNG or JPG, up to 5MB"
        filledHint="Buyers scan this at checkout"
        icon={<QRCodeIcon width={26} height={26} color={colors.inkFaint} />}
        value={qrImage}
        onPress={handlePickQR}
        error={qrError}
      />
    </OpenStoreStepLayout>
  );
}
