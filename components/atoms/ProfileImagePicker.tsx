import { CameraIcon, UploadIcon, UserIcon } from "@/components/icons";
import { Typography } from "@/components/ui/Typography";
import { getProfileImageUrl } from "@/lib/storage-helpers";
import * as ImagePicker from "expo-image-picker";
import React from "react";
import { Alert, Image, TouchableOpacity, View } from "react-native";
import { colors } from "@/constants/tokens";

interface ProfileImagePickerProps {
  value?: string | null;
  onChange: (uri: string | null) => void;
  name?: string;
  /** Optional caption above the avatar. Omitted by default — the camera badge
      is the affordance, and a label here just adds a gap above the form. */
  label?: string;
  /**
   * "avatar" (default) — the centred 96pt disc with a camera badge.
   * "row" — compact left-aligned row: dashed upload disc + title/hint. Used on
   * the onboarding forms, where the photo is optional and shouldn't dominate.
   */
  layout?: "avatar" | "row";
  /** `row` only. */
  title?: string;
  hint?: string;
}

/**
 * The avatar picker — v2.1.
 *
 * Speaks the same language as the pill inputs: white ground, one 1.5px
 * line-strong hairline, ink for the action. The old amber-filled disc broke R3
 * (tan is seasoning, never a large fill) and made an optional field the loudest
 * thing on the form.
 *
 * Owns no outer margin — the screen decides its spacing.
 */
export const ProfileImagePicker: React.FC<ProfileImagePickerProps> = ({
  value,
  onChange,
  name = "User",
  label,
  layout = "avatar",
  title = "Profile photo",
  hint = "Optional — add it now or later",
}) => {
  const pickImage = async () => {
    try {
      // Request permissions
      const permissionResult =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow access to your photos to upload a profile picture.",
        );
        return;
      }

      // Launch image picker
      // On Android: disable cropper to avoid dark UI theme
      // On iOS: enable cropper for better UX
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        onChange(result.assets[0].uri);
      }
    } catch (error) {
      console.error("Error picking image:", error);
      Alert.alert("Error", "Failed to pick image. Please try again.");
    }
  };

  const takePhoto = async () => {
    try {
      // Request permissions
      const permissionResult =
        await ImagePicker.requestCameraPermissionsAsync();

      if (!permissionResult.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow access to your camera to take a photo.",
        );
        return;
      }

      // Launch camera
      // On Android: disable cropper to avoid dark UI theme
      // On iOS: enable cropper for better UX
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        onChange(result.assets[0].uri);
      }
    } catch (error: any) {
      console.error("Error taking photo:", error);

      // Handle camera not available on simulator gracefully
      if (error?.message?.includes("Camera not available")) {
        Alert.alert(
          "Camera Not Available",
          'The camera is not available on simulator. Please use "Choose from Library" or test on a physical device.',
          [{ text: "OK" }],
        );
      } else {
        Alert.alert("Error", "Failed to take photo. Please try again.");
      }
    }
  };

  const showOptions = () => {
    Alert.alert("Profile Picture", "Choose an option", [
      { text: "Take Photo", onPress: takePhoto },
      { text: "Choose from Library", onPress: pickImage },
      { text: "Cancel", style: "cancel" },
      ...(value
        ? [
            {
              text: "Remove Photo",
              onPress: () => onChange(null),
              style: "destructive" as const,
            },
          ]
        : []),
    ]);
  };

  // ── Compact row: dashed disc + copy ──────────────────────────────
  if (layout === "row") {
    return (
      <TouchableOpacity
        onPress={showOptions}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={
          value ? "Change profile photo" : "Add a profile photo (optional)"
        }
        testID="profile-image-picker"
        className="flex-row items-center gap-4"
      >
        {value ? (
          <Image
            source={{ uri: getProfileImageUrl(value) }}
            className="w-14 h-14 rounded-full border-[1.5px] border-line-strong"
          />
        ) : (
          // Dashed ring reads as "empty, drop something here" — a solid border
          // would look like a filled field.
          <View className="w-14 h-14 rounded-full items-center justify-center border-[1.5px] border-dashed border-line-strong">
            <UploadIcon width={22} height={22} color={colors.inkSoft} />
          </View>
        )}

        <View className="flex-1">
          <Typography variation="h3" className="text-ink font-sans-bold">
            {title}
          </Typography>
          <Typography variation="h5" className="text-ink-faint font-sans-regular">
            {value ? "Tap to change or remove" : hint}
          </Typography>
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View className="items-center">
      {label ? (
        <Typography variation="h4" className="text-ink mb-3">
          {label}
        </Typography>
      ) : null}

      <TouchableOpacity
        onPress={showOptions}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={
          value ? "Change profile photo" : "Add a profile photo (optional)"
        }
        testID="profile-image-picker"
      >
        {value ? (
          <Image
            source={{ uri: getProfileImageUrl(value) }}
            className="w-24 h-24 rounded-full border-[1.5px] border-line-strong"
          />
        ) : (
          <View className="w-24 h-24 rounded-full bg-canvas border-[1.5px] border-line-strong justify-center items-center">
            <UserIcon width={36} height={36} color={colors.inkFaint} />
          </View>
        )}

        {/* Ink badge — the one action, in the system's voice rather than amber */}
        <View className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-ink border-2 border-white justify-center items-center">
          <CameraIcon width={14} height={14} color={colors.white} />
        </View>
      </TouchableOpacity>
    </View>
  );
};
