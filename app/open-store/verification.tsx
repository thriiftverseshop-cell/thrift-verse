import { RHFInput } from "@/components/forms/ReactHookForm";
import {
  CameraIcon,
  CheckmarkSealFillIcon,
  UploadIcon,
} from "@/components/icons";
import { OpenStoreStepLayout, OpenStoreUploadRow } from "@/components/open-store";
import { Typography } from "@/components/ui/Typography/Typography";
import { OPEN_STORE_COMPLETE_MODE } from "@/constants/open-store";
import { alpha, colors } from "@/constants/tokens";
import { Events, track } from "@/lib/analytics/events";
import { submitStoreVerification } from "@/lib/database-helpers";
import { pickImage, takePhoto } from "@/lib/image-picker-helpers";
import { uploadVerificationDocument } from "@/lib/storage-helpers";
import {
  OpenStoreVerificationForm,
  openStoreVerificationSchema,
} from "@/lib/validations/open-store";
import { fetchUserProfile } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, View } from "react-native";

const BADGE = 22;

/**
 * Open Store — step 5/5: verification, skippable by design.
 *
 * The store can already list — step 4 flipped `seller_onboarding_completed` —
 * so nothing here may block the finish line. But buyers only see a store's
 * listings once it is verified (profiles.listing_visible, migration 050), and
 * the copy says so plainly. Both paths land on the same screen; the only
 * difference is whether a review request goes with them: success for a new
 * store, the dashboard for an existing one finishing setup (`?mode=complete`).
 */
export default function OpenStoreVerificationScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const profile = useAppSelector((state) => state.profile.profile);
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const completing = mode === OPEN_STORE_COMPLETE_MODE;

  const [certificate, setCertificate] = useState<string | null>(
    profile?.pan_doc_image || null,
  );
  const [ownerId, setOwnerId] = useState<string | null>(
    profile?.owner_id_image || null,
  );
  const [certificateError, setCertificateError] = useState<string>();
  const [ownerIdError, setOwnerIdError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<OpenStoreVerificationForm>({
    resolver: yupResolver(openStoreVerificationSchema),
    mode: "onBlur",
    defaultValues: { registrationNumber: profile?.pan_number || "" },
  });

  const storeName =
    profile?.seller_data?.store_name || profile?.name || "Your store";

  const handlePickCertificate = async () => {
    const result = await pickImage();
    if (result.error) {
      setCertificateError(result.error);
      return;
    }
    if (result.uri) {
      setCertificate(result.uri);
      setCertificateError(undefined);
    }
  };

  // Camera only, deliberately: a photo taken now is far harder to pass off as
  // someone else's document than a file chosen from a gallery.
  const handleCaptureOwnerId = async () => {
    const result = await takePhoto();
    if (result.error) {
      setOwnerIdError(result.error);
      return;
    }
    if (result.uri) {
      setOwnerId(result.uri);
      setOwnerIdError(undefined);
    }
  };

  const finish = () =>
    router.replace(completing ? "/(tabs)/home" : "/open-store/success");

  const onSubmit = async (data: OpenStoreVerificationForm) => {
    if (!profile) {
      setError("We couldn't load your store. Please sign in again.");
      return;
    }
    if (!certificate) {
      setCertificateError("Upload your registration certificate");
      return;
    }
    if (!ownerId) {
      setOwnerIdError("Take a photo of your ID");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      // Only fresh local files need uploading — a stored document is already a
      // remote URL, so resubmitting after a rejection doesn't re-upload it.
      const upload = async (uri: string) =>
        uri.startsWith("http")
          ? { success: true, url: uri }
          : await uploadVerificationDocument(profile.id, uri);

      const [certUpload, idUpload] = await Promise.all([
        upload(certificate),
        upload(ownerId),
      ]);

      if (!certUpload.success || !certUpload.url) {
        track(Events.UPLOAD_FAILED);
        setError("We couldn't upload your certificate. Please try again.");
        setLoading(false);
        return;
      }
      if (!idUpload.success || !idUpload.url) {
        track(Events.UPLOAD_FAILED);
        setError("We couldn't upload your ID photo. Please try again.");
        setLoading(false);
        return;
      }

      const result = await submitStoreVerification({
        userId: profile.id,
        panNumber: data.registrationNumber.trim(),
        panDocImage: certUpload.url,
        ownerIdType: "national_id",
        ownerIdImage: idUpload.url,
        // The reviewer uses this to cross-check the store against a real
        // presence; step 3 already collected it, so don't ask twice.
        socialMediaLink: profile.seller_data?.instagram_handle
          ? `https://instagram.com/${profile.seller_data.instagram_handle}`
          : "",
      });

      if (!result.success) {
        setError("We couldn't submit your request. Please try again.");
        setLoading(false);
        return;
      }

      track(Events.VERIFY_STORE_SUBMITTED);
      // "Skip for now" calls finish() directly, so this step only counts a submit.
      if (!completing) track("store_open_step_verification");
      await dispatch(fetchUserProfile(profile.id));
      finish();
    } catch (err) {
      console.error("Error in open-store verification step:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <OpenStoreStepLayout
      step={5}
      showCounter={!completing}
      eyebrow="Needed before buyers see your products"
      title="Get your store verified"
      subtitle="Buyers only see products from verified stores. Send your documents and our team reviews them, usually within a couple of days."
      // With no history (a relaunch resumed here) fall back to the store /
      // closet fork: the account exists, so the intro would just bounce here.
      onBack={() =>
        router.canGoBack()
          ? router.back()
          : router.replace("/open-store/confirm")
      }
      onContinue={handleSubmit(onSubmit)}
      ctaLabel={completing ? "Submit for review" : "Submit & open my store"}
      loading={loading}
      error={error}
      below={
        <Pressable
          onPress={finish}
          disabled={loading}
          accessibilityRole="button"
          testID="open-store-skip-verification"
        >
          <View className="flex-row items-center gap-1">
            <Typography
              variation="body"
              className="text-caramel font-sans-bold"
            >
              Skip for now
            </Typography>
            <Typography variation="body" className="text-ink-faint">
              — products stay hidden until verified
            </Typography>
          </View>
        </Pressable>
      }
    >
      {/* A preview of the reward, not decoration: the badge is the whole reason
          to hand over documents, so show it on their own store name. */}
      <View className="flex-row items-center self-start bg-canvas rounded-full pl-4 pr-4 py-2.5">
        <Typography variation="h5" className="text-ink" numberOfLines={1}>
          {storeName}
        </Typography>
        <View
          className="items-center justify-center mx-2"
          style={{
            width: BADGE,
            height: BADGE,
            borderRadius: BADGE / 2,
            backgroundColor: alpha(colors.amber, 0.18),
          }}
        >
          <CheckmarkSealFillIcon
            width={14}
            height={14}
            color={colors.caramel}
          />
        </View>
        <Typography variation="body-sm" className="text-ink-faint">
          how buyers will see it
        </Typography>
      </View>

      <RHFInput
        control={control}
        name="registrationNumber"
        label="Store registration number"
        placeholder="e.g. 123456/078/079"
        autoCapitalize="characters"
        autoCorrect={false}
      />

      <OpenStoreUploadRow
        label="Store registration certificate"
        title="Upload certificate"
        hint="JPG or PNG — clearly readable"
        filledHint="Sent to our team for review"
        icon={<UploadIcon width={24} height={24} color={colors.inkFaint} />}
        value={certificate}
        onPress={handlePickCertificate}
        error={certificateError}
      />

      <OpenStoreUploadRow
        label="Owner's national ID"
        title="Take a photo of your ID"
        hint="Camera only — gallery uploads aren't accepted"
        filledHint="Sent to our team for review"
        icon={<CameraIcon width={24} height={24} color={colors.inkFaint} />}
        value={ownerId}
        onPress={handleCaptureOwnerId}
        error={ownerIdError}
      />
    </OpenStoreStepLayout>
  );
}
