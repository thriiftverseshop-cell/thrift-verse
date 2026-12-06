import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { checkUsernameExists, updateUserProfile } from "@/lib/database-helpers";
import {
  hasFieldErrors,
  hasProfileChanges,
  type ProfileFieldErrors,
  type ProfileFields,
  profileFields,
  validateProfileFields,
} from "@/lib/profile-form";
import { uploadProfileImage } from "@/lib/storage-helpers";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchUserProfile } from "@/store/profileSlice";
import { useState } from "react";

const NO_ERRORS: ProfileFieldErrors = { name: "", username: "", phone: "" };
const isLocalFile = (uri: string | null) => !!uri && (uri.startsWith("file") || uri.startsWith("ph://"));

/**
 * The profile edit form: seeded from the stored profile, saved back with new
 * photos uploaded first. `seller_data` is merged, never replaced, so keys this
 * form doesn't show (payout details, onboarding flags) survive a save.
 */
export function useEditProfileForm() {
  const dispatch = useAppDispatch();
  const toast = useToast();
  const user = useAppSelector((state) => state.auth.user);
  const profile = useAppSelector((state) => state.profile.profile) as any;
  // Edits are held against the profile they started from, so a reload after
  // saving (a new profile object) drops back to the stored values on its own.
  const [edit, setEdit] = useState<{ source: unknown; fields: ProfileFields } | null>(null);
  const [errors, setErrors] = useState<ProfileFieldErrors>(NO_ERRORS);
  const [saving, setSaving] = useState(false);

  const saved = profileFields(profile);
  const fields = edit && edit.source === profile ? edit.fields : saved;

  /** Uploads a newly picked photo; ok:false means the upload failed. */
  const uploadIfNew = async (uri: string | null, previous: string | null) => {
    if (!user?.id || !uri || uri === previous || !isLocalFile(uri)) return { ok: true, url: uri };
    const upload = await uploadProfileImage(user.id, uri);
    return upload.success && upload.url ? { ok: true, url: upload.url } : { ok: false, url: null };
  };

  const save = async () => {
    const found = validateProfileFields(fields);
    setErrors(found);
    if (!user?.id || hasFieldErrors(found)) return;

    const username = fields.username.trim().toLowerCase();
    setSaving(true);
    try {
      if (username !== profile?.store_username && (await checkUsernameExists(username))) {
        setErrors((current) => ({ ...current, username: "That username is already taken." }));
        return;
      }

      const photo = await uploadIfNew(fields.imageUri, saved.imageUri);
      const storePhoto = photo.ok ? await uploadIfNew(fields.storeImageUri, saved.storeImageUri) : { ok: false, url: null };
      if (!photo.ok || !storePhoto.ok) {
        track(Events.UPLOAD_FAILED);
        toast.error("Couldn't upload your photo. Please try again.");
        return;
      }

      const result = await updateUserProfile({
        userId: user.id,
        name: fields.name.trim(),
        store_username: username,
        bio: fields.bio.trim(),
        address: fields.address.trim(),
        phone_number: fields.phoneNumber.trim(),
        seller_data: {
          ...(profile?.seller_data ?? {}),
          district: fields.district,
          store_image: storePhoto.url,
          ...(profile?.seller_type === "store" && { store_name: fields.storeName.trim() }),
          ...(profile?.seller_type === "closet" && { instagram_handle: fields.instagramHandle.trim() }),
        },
        ...(photo.url !== saved.imageUri && { profile_image: photo.url ?? undefined }),
      });

      if (!result.success) {
        toast.error("Couldn't save your profile. Please try again.");
        return;
      }
      track(Events.PROFILE_EDITED);
      await dispatch(fetchUserProfile(user.id));
      toast.success("Profile updated.");
    } finally {
      setSaving(false);
    }
  };

  return {
    fields,
    set: <K extends keyof ProfileFields>(key: K, value: ProfileFields[K]) =>
      setEdit({ source: profile, fields: { ...fields, [key]: value } }),
    errors,
    clearError: (key: keyof ProfileFieldErrors) => setErrors((current) => (current[key] ? { ...current, [key]: "" } : current)),
    email: user?.email ?? "",
    sellerType: (profile?.seller_type ?? "") as "store" | "closet" | "",
    isDirty: hasProfileChanges(fields, saved),
    saving,
    save,
  };
}
