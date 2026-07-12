import { InfoBox } from "@/components/atoms/InfoBox";
import { UploadBox } from "@/components/atoms/UploadBox";
import { RHFInput, RHFSelect } from "@/components/forms/ReactHookForm";
import {
  CheckmarkSealFillIcon,
  ClockIcon,
  PhotoStackIcon,
  ReceiptIcon,
  StoreIcon,
  WarningFillIcon,
} from "@/components/icons";
import { ScreenLayout } from "@/components/layouts";
import { ActionModal } from "@/components/ui/ActionModal";
import { Button } from "@/components/ui/Button/Button";
import { Typography } from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import { submitStoreVerification } from "@/lib/database-helpers";
import { getProfileImageUrl, uploadVerificationDocument } from "@/lib/storage-helpers";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, ScrollView, View } from "react-native";
import * as yup from "yup";

const ID_TYPE_OPTIONS = [
  { label: "Citizenship Certificate", value: "citizenship" },
  { label: "Passport", value: "passport" },
  { label: "National ID Card", value: "national_id" },
];

const schema = yup.object({
  panNumber: yup
    .string()
    .trim()
    .min(3, "Enter a valid PAN number")
    .max(30, "PAN number is too long")
    .required("Store PAN number is required"),
  ownerIdType: yup
    .string()
    .oneOf(["citizenship", "passport", "national_id"], "Select an ID type")
    .required("Select which ID document you're submitting"),
  ownerIdImage: yup.string().required("Owner ID document image is required"),
  panDocImage: yup.string().required("PAN document image is required"),
});

type FormData = yup.InferType<typeof schema>;

export default function VerifyStoreScreen() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const user = useAppSelector((s) => s.auth.user);
  const profile = useAppSelector((s) => s.profile.profile);

  const status = profile?.verification_status ?? "unverified";
  const isStore = profile?.seller_type === "store";
  // Show the submission form for a store that has never submitted or was
  // rejected (resubmission). Pending / approved show a status panel instead.
  const showForm = isStore && (status === "unverified" || status === "rejected");

  const [ownerIdUri, setOwnerIdUri] = useState<string | null>(null);
  const [panDocUri, setPanDocUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingData, setPendingData] = useState<FormData | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<FormData>({
    resolver: yupResolver(schema) as any,
    defaultValues: {
      panNumber: "",
      ownerIdType: undefined,
      ownerIdImage: "",
      panDocImage: "",
    },
  });

  const pickImage = async (
    onPicked: (uri: string) => void,
  ): Promise<void> => {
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

  const handlePressSubmit = handleSubmit((data) => {
    setPendingData(data);
    setShowConfirmModal(true);
  });

  const handleConfirmSubmit = async () => {
    if (!pendingData || !user?.id) return;

    setSaving(true);
    setShowConfirmModal(false);

    try {
      // Upload both documents (local picks only — existing URLs pass through).
      const ownerUpload = ownerIdUri?.startsWith("http")
        ? { success: true, url: ownerIdUri }
        : await uploadVerificationDocument(user.id, ownerIdUri ?? "");
      if (!ownerUpload.success || !ownerUpload.url) {
        toast.error("Failed to upload your ID document. Please try again.");
        return;
      }

      const panUpload = panDocUri?.startsWith("http")
        ? { success: true, url: panDocUri }
        : await uploadVerificationDocument(user.id, panDocUri ?? "");
      if (!panUpload.success || !panUpload.url) {
        toast.error("Failed to upload your PAN document. Please try again.");
        return;
      }

      const result = await submitStoreVerification({
        userId: user.id,
        panNumber: pendingData.panNumber,
        ownerIdType: pendingData.ownerIdType as FormData["ownerIdType"],
        ownerIdImage: ownerUpload.url,
        panDocImage: panUpload.url,
      });

      if (!result.success) {
        toast.error("Failed to submit verification. Please try again.");
        return;
      }

      await dispatch(fetchUserProfile(user.id));
      toast.success("Verification submitted! We'll review it shortly.");
    } catch {
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setSaving(false);
      setPendingData(null);
    }
  };

  return (
    <ScreenLayout title="Store Verification" contentBackgroundColor="#F5F5F5">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        <View className="gap-6 py-6">
          {/* Not a store seller — verification doesn't apply */}
          {!isStore && (
            <View className="items-center gap-4 py-10">
              <View className="w-20 h-20 rounded-full bg-slate-100 items-center justify-center">
                <StoreIcon width={36} height={36} color="#94A3B8" />
              </View>
              <Typography variation="h3" className="text-center">
                Verification is for stores
              </Typography>
              <Typography
                variation="body"
                className="text-center text-slate-500 px-6"
              >
                Store verification is only available for store seller accounts.
              </Typography>
            </View>
          )}

          {/* Approved */}
          {isStore && status === "approved" && (
            <View className="items-center gap-4 py-8">
              <View className="w-20 h-20 rounded-full bg-green-100 items-center justify-center">
                <CheckmarkSealFillIcon width={40} height={40} color="#10b981" />
              </View>
              <Typography variation="h3" className="text-center">
                Your store is verified
              </Typography>
              <Typography
                variation="body"
                className="text-center text-slate-500 px-6"
              >
                Your store is now verified and visible to shoppers in the
                Explore section across the app and website.
              </Typography>
            </View>
          )}

          {/* Pending review */}
          {isStore && status === "pending" && (
            <View className="items-center gap-4 py-8">
              <View className="w-20 h-20 rounded-full bg-amber-100 items-center justify-center">
                <ClockIcon width={36} height={36} color="#92400E" />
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

          {/* Header + rejection reason for the form states */}
          {showForm && (
            <>
              <View className="gap-2">
                <Typography variation="h2">Verify your store</Typography>
                <Typography variation="body" className="text-slate-500">
                  Submit your store PAN and ownership documents. Once approved,
                  your store appears in the Explore section.
                </Typography>
              </View>

              {status === "rejected" && (
                <View className="gap-2">
                  <InfoBox
                    type="error"
                    message={
                      profile?.verification_rejection_reason
                        ? `Your previous request was rejected: ${profile.verification_rejection_reason}`
                        : "Your previous request was rejected. Please review your documents and resubmit."
                    }
                  />
                </View>
              )}

              {/* PAN number */}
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
                  leftIcon={<ReceiptIcon color="#94A3B8" />}
                />
              </View>

              {/* ID type */}
              <View className="gap-3">
                <Typography variation="body" className="font-sans-semibold">
                  OWNER ID DOCUMENT TYPE
                </Typography>
                <RHFSelect
                  control={control}
                  name="ownerIdType"
                  placeholder="Select document type"
                  modalTitle="Select ID document"
                  options={ID_TYPE_OPTIONS}
                />
              </View>

              {/* Owner ID image */}
              <View className="gap-3">
                <Typography variation="body" className="font-sans-semibold">
                  OWNER ID DOCUMENT IMAGE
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

              {/* PAN document image */}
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

              <InfoBox
                type="info"
                message="Your documents are used only to verify your store and are reviewed securely by our team."
              />

              <Button
                label={
                  status === "rejected"
                    ? "Resubmit for Verification"
                    : "Submit for Verification"
                }
                variant="primary"
                onPress={handlePressSubmit}
                isLoading={saving}
                disabled={saving}
                fullWidth
              />
            </>
          )}
        </View>
      </ScrollView>

      <ActionModal
        visible={showConfirmModal}
        icon={<CheckmarkSealFillIcon width={24} height={24} color="#3B3030" />}
        title="Submit for Verification?"
        description="Make sure your PAN number and document images are clear and accurate. Our team will review your store before it goes live in Explore."
        primaryLabel="Submit"
        secondaryLabel="Go Back"
        onPrimary={handleConfirmSubmit}
        onSecondary={() => setShowConfirmModal(false)}
        primaryLoading={saving}
      />
    </ScreenLayout>
  );
}
