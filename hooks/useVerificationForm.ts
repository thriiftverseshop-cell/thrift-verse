import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { submitClosetVerification, submitStoreVerification } from "@/lib/database-helpers";
import { uploadVerificationDocument } from "@/lib/storage-helpers";
import { closetVerificationSchema, type VerificationFormData, storeVerificationSchema } from "@/lib/validations/verification";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { yupResolver } from "@hookform/resolvers/yup";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Alert } from "react-native";

/**
 * The verification request: a social link and a government ID for everyone,
 * plus PAN details for stores. Prefilled with the last submission so a
 * rejected seller only fixes what was wrong.
 */
export function useVerificationForm(onSubmitted: () => void) {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const user = useAppSelector((s) => s.auth.user);
  const profile = useAppSelector((s) => s.profile.profile) as any;
  const isStore = profile?.seller_type === "store";
  const [saving, setSaving] = useState(false);

  const form = useForm<VerificationFormData>({
    resolver: yupResolver(isStore ? storeVerificationSchema : closetVerificationSchema) as any,
    // `values` (not defaultValues) so the form follows the profile as it loads
    // and after a rejection, without an effect.
    values: {
      socialMediaLink: profile?.social_media_link ?? "",
      panNumber: profile?.pan_number ?? "",
      ownerIdType: profile?.owner_id_type ?? undefined,
      ownerIdImage: profile?.owner_id_image ?? "",
      panDocImage: profile?.pan_doc_image ?? "",
    },
  });

  const pickImage = async (field: "ownerIdImage" | "panDocImage") => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Photo access needed", "Allow photo access so you can upload your documents.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, quality: 0.9 });
    if (!result.canceled && result.assets[0]) form.setValue(field, result.assets[0].uri, { shouldValidate: true });
  };

  /** Already-stored documents are URLs and pass straight through. */
  const upload = async (uri: string) =>
    uri.startsWith("http") ? { success: true, url: uri } : uploadVerificationDocument(user!.id, uri);

  const submit = form.handleSubmit(async (data) => {
    if (!user?.id) return;
    setSaving(true);
    try {
      const idDoc = await upload(data.ownerIdImage);
      if (!idDoc.success || !idDoc.url) {
        track(Events.UPLOAD_FAILED);
        toast.error("Couldn't upload your ID document. Please try again.");
        return;
      }

      let result;
      if (isStore) {
        const panDoc = await upload(data.panDocImage ?? "");
        if (!panDoc.success || !panDoc.url) {
          track(Events.UPLOAD_FAILED);
          toast.error("Couldn't upload your PAN document. Please try again.");
          return;
        }
        result = await submitStoreVerification({
          userId: user.id,
          socialMediaLink: data.socialMediaLink,
          ownerIdType: data.ownerIdType,
          ownerIdImage: idDoc.url,
          panNumber: data.panNumber ?? "",
          panDocImage: panDoc.url,
        });
      } else {
        result = await submitClosetVerification({
          userId: user.id,
          socialMediaLink: data.socialMediaLink,
          ownerIdType: data.ownerIdType,
          ownerIdImage: idDoc.url,
        });
      }

      if (!result.success) {
        toast.error("Couldn't submit your request. Please try again.");
        return;
      }
      // Closets send the same verification request, so it counts too.
      track(Events.VERIFY_STORE_SUBMITTED);
      await dispatch(fetchUserProfile(user.id));
      onSubmitted();
      toast.success("Sent — we'll review it shortly.");
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  });

  return { form, isStore, saving, pickImage, submit };
}
