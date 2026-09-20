import { InfoBox } from "@/components/atoms/InfoBox";
import { UploadBox } from "@/components/atoms/UploadBox";
import { RHFInput, RHFSelect } from "@/components/forms/ReactHookForm";
import {
  CheckmarkSealFillIcon,
  ClockIcon,
  PhotoStackIcon,
  ReceiptIcon,
  StoreIcon,
} from "@/components/icons";
import { ScreenLayout } from "@/components/layouts";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button/Button";
import { Typography } from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import {
  submitClosetVerification,
  submitStoreVerification,
} from "@/lib/database-helpers";
import {
  getProfileImageUrl,
  uploadVerificationDocument,
} from "@/lib/storage-helpers";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, ScrollView, View } from "react-native";
import * as yup from "yup";
import { alpha, colors } from "@/constants/tokens";

const ID_TYPE_OPTIONS = [
  { label: "Citizenship Certificate", value: "citizenship" },
  { label: "Passport", value: "passport" },
  { label: "National ID Card", value: "national_id" },
];

// Required for both cases: a public social media profile link.
const socialMediaLink = yup
  .string()
  .trim()
  .min(4, "Enter a valid social media link")
  .max(200, "Link is too long")
  .required("Add your social media link");

// A government-issued ID document — owner ID for a store, the user's own ID
// for a closet. Shared by both cases.
const ownerIdType = yup
  .string()
  .oneOf(["citizenship", "passport", "national_id"], "Select an ID type")
  .required("Select which ID document you're submitting");
const ownerIdImage = yup
  .string()
  .required("Government ID document image is required");

// Store (seller): base items + social link + government ID + PAN docs.
const storeSchema = yup.object({
  socialMediaLink,
  ownerIdType,
  ownerIdImage,
  panNumber: yup
    .string()
    .trim()
    .min(3, "Enter a valid PAN number")
    .max(30, "PAN number is too long")
    .required("Store PAN number is required"),
  panDocImage: yup.string().required("PAN document image is required"),
});

// Closet: base items + social link + a government ID document (no PAN).
const closetSchema = yup.object({
  socialMediaLink,
  ownerIdType,
  ownerIdImage,
});

type FormData = yup.InferType<typeof storeSchema>;

// The 3 base items an admin verifies for every account, regardless of case.
const BASE_REQUIREMENTS = [
  "A clear profile photo or logo",
  "A clear address and a contact number",
  "At least 5 products listed on your store",
];

export default function VerifyStoreScreen() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const user = useAppSelector((s) => s.auth.user);
  const profile = useAppSelector((s) => s.profile.profile);

  const status = profile?.verification_status ?? "unverified";
  const isStore = profile?.seller_type === "store";
  const isCloset = profile?.seller_type === "closet";
  const canVerify = isStore || isCloset;
  // Show the submission form for an eligible account that has never submitted
  // or was rejected (resubmission). Pending / approved show a status panel.
  const showForm =
    canVerify && (status === "unverified" || status === "rejected");

  const [ownerIdUri, setOwnerIdUri] = useState<string | null>(null);
  const [panDocUri, setPanDocUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showFormSheet, setShowFormSheet] = useState(false);

  // Requirements shown on the highlighted card. Base items are checked by the
  // admin from profile data; the rest are collected in the request form.
  const checklistItems = [
    ...BASE_REQUIREMENTS,
    "A public social media link",
    isStore
      ? "PAN number + owner ID & PAN documents"
      : "A government-issued ID document",
  ];

  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(isStore ? storeSchema : closetSchema) as any,
    defaultValues: {
      socialMediaLink: "",
      panNumber: "",
      ownerIdType: undefined,
      ownerIdImage: "",
      panDocImage: "",
    },
  });

  // Prefill the form with what was submitted last time (e.g. on a rejected
  // resubmission) so the user only has to fix the field(s) at fault. Keyed on
  // the account + its status so it runs once per load, not on every keystroke.
  useEffect(() => {
    if (!profile) return;
    reset({
      socialMediaLink: profile.social_media_link ?? "",
      panNumber: profile.pan_number ?? "",
      ownerIdType: profile.owner_id_type ?? undefined,
      ownerIdImage: profile.owner_id_image ?? "",
      panDocImage: profile.pan_doc_image ?? "",
    });
    setOwnerIdUri(profile.owner_id_image ?? null);
    setPanDocUri(profile.pan_doc_image ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id, profile?.verification_status]);

  const pickImage = async (onPicked: (uri: string) => void): Promise<void> => {
    const { status: perm } =
      await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm !== "granted") {
      Alert.alert(
        "Permission Required",
        "Please allow access to your photo library to upload your documents.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      quality: 0.9,
    });

    if (!result.canceled && result.assets[0]) {
      onPicked(result.assets[0].uri);
    }
  };

  const handlePickOwnerId = () =>
    pickImage((uri) => {
      setOwnerIdUri(uri);
      setValue("ownerIdImage", uri, { shouldValidate: true });
    });

  const handlePickPanDoc = () =>
    pickImage((uri) => {
      setPanDocUri(uri);
      setValue("panDocImage", uri, { shouldValidate: true });
    });

  // Submits directly once the in-sheet form is valid — no confirmation step.
  const handlePressSubmit = handleSubmit(async (data) => {
    if (!user?.id) return;

    // Keep the sheet open with the button in its loading state; only close it
    // once the request has actually completed.
    setSaving(true);

    try {
      // Both cases upload the government ID document (local picks only —
      // existing URLs pass through).
      const ownerUpload = ownerIdUri?.startsWith("http")
        ? { success: true, url: ownerIdUri }
        : await uploadVerificationDocument(user.id, ownerIdUri ?? "");
      if (!ownerUpload.success || !ownerUpload.url) {
        toast.error("Failed to upload your ID document. Please try again.");
        return;
      }

      // Closet: social link + government ID only (no PAN).
      if (isCloset) {
        const result = await submitClosetVerification({
          userId: user.id,
          socialMediaLink: data.socialMediaLink,
          ownerIdType: data.ownerIdType as FormData["ownerIdType"],
          ownerIdImage: ownerUpload.url,
        });
        if (!result.success) {
          toast.error("Failed to submit verification. Please try again.");
          return;
        }
        await dispatch(fetchUserProfile(user.id));
        setShowFormSheet(false);
        toast.success("Verification submitted! We'll review it shortly.");
        return;
      }

      // Store: additionally upload the PAN document.
      const panUpload = panDocUri?.startsWith("http")
        ? { success: true, url: panDocUri }
        : await uploadVerificationDocument(user.id, panDocUri ?? "");
      if (!panUpload.success || !panUpload.url) {
        toast.error("Failed to upload your PAN document. Please try again.");
        return;
      }

      const result = await submitStoreVerification({
        userId: user.id,
        panNumber: data.panNumber,
        ownerIdType: data.ownerIdType as FormData["ownerIdType"],
        ownerIdImage: ownerUpload.url,
        panDocImage: panUpload.url,
        socialMediaLink: data.socialMediaLink,
      });

      if (!result.success) {
        toast.error("Failed to submit verification. Please try again.");
        return;
      }

      await dispatch(fetchUserProfile(user.id));
      setShowFormSheet(false);
      toast.success("Verification submitted! We'll review it shortly.");
    } catch {
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setSaving(false);
    }
  });

  return (
    <ScreenLayout title="Store Verification" contentBackgroundColor={colors.canvasSunk}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View className="gap-6 py-6">
          {/* No seller_type set — verification doesn't apply */}
          {!canVerify && (
            <View className="items-center gap-4 py-10">
              <View className="w-20 h-20 rounded-full bg-slate-100 items-center justify-center">
                <StoreIcon width={36} height={36} color={colors.inkFaint} />
              </View>
              <Typography variation="h3" className="text-center">
                Verification unavailable
              </Typography>
              <Typography
                variation="body"
                className="text-center text-slate-500 px-6"
              >
                Finish setting up your account to request verification.
              </Typography>
            </View>
          )}

          {/* Approved */}
          {canVerify && status === "approved" && (
            <View className="items-center gap-4 py-8">
              <View className="w-20 h-20 rounded-full bg-green-100 items-center justify-center">
                <CheckmarkSealFillIcon width={40} height={40} color={colors.success} />
              </View>
              <Typography variation="h3" className="text-center">
                {isStore ? "Your store is verified" : "You're verified"}
              </Typography>
              <Typography
                variation="body"
                className="text-center text-slate-500 px-6"
              >
                {isStore ? "Your store is" : "Your closet is"} now verified and
                visible to shoppers in the Explore section across the app and
                website.
              </Typography>
            </View>
          )}

          {/* Pending review */}
          {canVerify && status === "pending" && (
            <View className="items-center gap-4 py-8">
              <View className="w-20 h-20 rounded-full bg-amber-100 items-center justify-center">
                <ClockIcon width={36} height={36} color={colors.warningText} />
              </View>
              <Typography variation="h3" className="text-center">
                Verification under review
              </Typography>
              <Typography
                variation="body"
                className="text-center text-slate-500 px-6"
              >
                We&apos;ve received your documents. Our team is reviewing your
                store and you&apos;ll be notified once a decision is made.
              </Typography>
            </View>
          )}

          {/* Highlighted checklist + entry point to the request form */}
          {showForm && (
            <>
              <View className="gap-2">
                <Typography variation="h2">
                  {isStore ? "Verify your store" : "Get verified"}
                </Typography>
                <Typography variation="body" className="text-slate-500">
                  {isStore
                    ? "Meet the checklist below, then submit your PAN and ownership documents. Once approved, your store appears in the Explore section."
                    : "Meet the checklist below, then request verification. Once approved, your closet appears in the Explore section."}
                </Typography>
              </View>

              {/* Highlighted "what we check" card — premium, brand-accented */}
              <View
                className="rounded-3xl p-5 gap-4"
                style={{
                  backgroundColor: alpha(colors.ink, 0.05),
                  borderWidth: 1,
                  borderColor: alpha(colors.ink, 0.10),
                }}
              >
                <View className="flex-row items-center gap-3">
                  <View className="w-11 h-11 rounded-2xl items-center justify-center bg-brand-espresso">
                    <CheckmarkSealFillIcon
                      width={22}
                      height={22}
                      color={colors.white}
                    />
                  </View>
                  <View className="flex-1">
                    <Typography variation="h3" className="text-brand-espresso">
                      What we check
                    </Typography>
                    <Typography variation="body-sm" className="text-slate-500">
                      Meet these to earn the verified badge
                    </Typography>
                  </View>
                </View>

                <View className="gap-3">
                  {checklistItems.map((item) => (
                    <View key={item} className="flex-row items-start gap-3">
                      <View
                        className="w-5 h-5 rounded-full items-center justify-center mt-0.5"
                        style={{ backgroundColor: alpha(colors.ink, 0.12) }}
                      >
                        <CheckmarkSealFillIcon
                          width={12}
                          height={12}
                          color={colors.ink}
                        />
                      </View>
                      <Typography
                        variation="body-sm"
                        className="text-brand-espresso flex-1"
                      >
                        {item}
                      </Typography>
                    </View>
                  ))}
                </View>
              </View>

              {status === "rejected" && (
                <View className="gap-2">
                  <InfoBox
                    type="error"
                    message={
                      profile?.verification_rejection_reason
                        ? `Your previous request was rejected:\n${profile.verification_rejection_reason}`
                        : "Your previous request was rejected. Please review your documents and resubmit."
                    }
                  />
                </View>
              )}

              <Button
                label={
                  status === "rejected"
                    ? "Review & Resubmit"
                    : "Request Verification"
                }
                variant="primary"
                onPress={() => setShowFormSheet(true)}
                fullWidth
              />
            </>
          )}
        </View>
      </ScrollView>

      {/* Request form — presented in the reusable bottom sheet */}
      <BottomSheet
        visible={showFormSheet}
        // Block dismissal while a request is in flight — the sheet closes only
        // after the submission completes.
        onClose={() => {
          if (!saving) setShowFormSheet(false);
        }}
        title={isStore ? "Verify your store" : "Get verified"}
        subtitle={
          isStore
            ? "Submit your details and documents"
            : "Submit your details and government ID"
        }
        icon={<CheckmarkSealFillIcon width={20} height={20} color={colors.ink} />}
      >
        <View className="gap-6">
          {/* Social media link — required for both cases */}
          <View className="gap-3">
            <Typography variation="body" className="font-sans-semibold">
              SOCIAL MEDIA LINK
            </Typography>
            <Typography variation="body-sm" className="text-slate-400">
              A public Instagram, Facebook, or TikTok profile so we can confirm
              you&apos;re a real, active seller.
            </Typography>
            <RHFInput
              control={control}
              name="socialMediaLink"
              placeholder="https://instagram.com/yourhandle"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
            />
          </View>

          {/* Government ID document — both cases */}
          <View className="gap-3">
            <Typography variation="body" className="font-sans-semibold">
              {isStore ? "OWNER ID DOCUMENT TYPE" : "GOVERNMENT ID TYPE"}
            </Typography>
            <RHFSelect
              control={control}
              name="ownerIdType"
              placeholder="Select document type"
              modalTitle="Select ID document"
              options={ID_TYPE_OPTIONS}
            />
          </View>

          <View className="gap-3">
            <Typography variation="body" className="font-sans-semibold">
              {isStore ? "OWNER ID DOCUMENT IMAGE" : "GOVERNMENT ID IMAGE"}
            </Typography>
            <Typography variation="body-sm" className="text-slate-400">
              Upload a clear photo of the selected citizenship, passport, or
              national ID card.
            </Typography>
            <UploadBox
              icon={<PhotoStackIcon width={32} height={32} />}
              title="Upload ID Image"
              subtitle="PNG, JPG up to 5MB"
              onPress={handlePickOwnerId}
              image={ownerIdUri ? getProfileImageUrl(ownerIdUri) : null}
            />
            {errors.ownerIdImage?.message && (
              <Typography variation="body-sm" className="text-red-500">
                {errors.ownerIdImage.message}
              </Typography>
            )}
          </View>

          {/* Store-only: PAN number + PAN document */}
          {isStore && (
            <>
              <View className="gap-3">
                <Typography variation="body" className="font-sans-semibold">
                  STORE PAN NUMBER
                </Typography>
                <RHFInput
                  control={control}
                  name="panNumber"
                  placeholder="Enter your store PAN number"
                  autoCapitalize="characters"
                  autoCorrect={false}
                  leftIcon={<ReceiptIcon color={colors.inkFaint} />}
                />
              </View>

              <View className="gap-3">
                <Typography variation="body" className="font-sans-semibold">
                  PAN DOCUMENT IMAGE
                </Typography>
                <Typography variation="body-sm" className="text-slate-400">
                  Upload a clear photo of your PAN document.
                </Typography>
                <UploadBox
                  icon={<ReceiptIcon width={32} height={32} />}
                  title="Upload PAN Image"
                  subtitle="PNG, JPG up to 5MB"
                  onPress={handlePickPanDoc}
                  image={panDocUri ? getProfileImageUrl(panDocUri) : null}
                />
                {errors.panDocImage?.message && (
                  <Typography variation="body-sm" className="text-red-500">
                    {errors.panDocImage.message}
                  </Typography>
                )}
              </View>
            </>
          )}

          <InfoBox
            type="info"
            message="Your documents and links are used only to verify your account and are reviewed securely by our team."
          />

          <Button
            label={
              status === "rejected"
                ? "Resubmit for Verification"
                : isStore
                  ? "Submit for Verification"
                  : "Request Verification"
            }
            variant="primary"
            onPress={handlePressSubmit}
            isLoading={saving}
            disabled={saving}
            fullWidth
          />
        </View>
      </BottomSheet>
    </ScreenLayout>
  );
}
