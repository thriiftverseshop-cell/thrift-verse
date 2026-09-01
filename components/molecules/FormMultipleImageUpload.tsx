import { Typography } from "@/components/ui/Typography";

import { getProductImageUrl } from "@/lib/storage-helpers";
import { uploadMultipleImages } from "@/lib/upload-helpers";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { PhotoStackIcon, XIcon } from "@/components/icons";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  TouchableOpacity,
  View,
} from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface FormMultipleImageUploadProps {
  label?: string;
  value?: string[]; // Array of URLs
  onChange: (urls: string[]) => void;
  error?: string;
  hint?: string;
  maxImages?: number;
  bucket?: string;
  folder?: string;
}

export const FormMultipleImageUpload: React.FC<
  FormMultipleImageUploadProps
> = ({
  label = "Additional Images",
  value = [],
  onChange,
  error,
  hint,
  maxImages = 4,
  bucket = "products",
  folder = "products",
}) => {
  const [uploading, setUploading] = useState(false);

  const pickImages = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow access to your photo library to upload images."
        );
        return;
      }

      const remainingSlots = maxImages - value.length;
      if (remainingSlots <= 0) {
        Alert.alert(
          "Limit Reached",
          `You can only upload up to ${maxImages} additional images.`
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.8,
      });

      if (result.canceled || !result.assets.length) return;

      setUploading(true);

      try {
        const localUris = result.assets.map((asset) => asset.uri);
        const uploadResults = await uploadMultipleImages(
          localUris,
          bucket,
          folder
        );

        const failedUploads = uploadResults.filter((r) => !r.success);
        if (failedUploads.length > 0) {
          Alert.alert(
            "Upload Error",
            failedUploads[0].error || "Some images failed to upload"
          );
          setUploading(false);
          return;
        }

        const newUrls = uploadResults
          .filter((r) => r.success && r.url)
          .map((r) => r.url!);

        onChange([...value, ...newUrls]);
      } catch (uploadError) {
        console.error("Error uploading images:", uploadError);
        Alert.alert(
          "Upload Failed",
          "Failed to upload images. Please try again."
        );
      } finally {
        setUploading(false);
      }
    } catch (error) {
      console.error("Error picking images:", error);
      Alert.alert("Error", "Failed to pick images. Please try again.");
    }
  };

  const removeImage = (index: number) => {
    const newUrls = value.filter((_, i) => i !== index);
    onChange(newUrls);
  };

  return (
    <View className="mb-6">
      {/* Label with count */}
      <View className="flex-row items-center justify-between mb-3">
        <Typography variation="label"
          style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: 0.5 }}
        >
          {label}
        </Typography>
        <Typography variation="label"
          style={{ color: value.length >= maxImages ? colors.error : colors.inkSoft, fontSize: 12 }}
        >
          {value.length}/{maxImages}
        </Typography>
      </View>

      {/* Images Grid */}
      {value.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, marginBottom: 12 }}
        >
          {value.map((url, index) => (
            <View
              key={index}
              style={{
                width: 120,
                height: 120,
                borderRadius: 16,
                overflow: "hidden",
                position: "relative",
                backgroundColor: colors.canvasSunk,
              }}
            >
              <Image
                source={{ uri: getProductImageUrl(url) }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
              />
              {/* Remove Button */}
              <TouchableOpacity
                onPress={() => removeImage(index)}
                style={{
                  position: "absolute",
                  top: 8,
                  right: 8,
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  backgroundColor: alpha(colors.white, 0.95),
                  justifyContent: "center",
                  alignItems: "center",
                  shadowColor: colors.ink,
                  shadowOffset: { width: 0, height: 2 },
                  shadowOpacity: 0.1,
                  shadowRadius: 3,
                }}
                activeOpacity={0.8}
              >
                <XIcon width={14} height={14} color={colors.error} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}

      {/* Add Images Button */}
      {value.length < maxImages && (
        <TouchableOpacity
          onPress={pickImages}
          disabled={uploading}
          style={{
            height: value.length > 0 ? 100 : 160,
            borderRadius: 20,
            borderWidth: 3,
            borderStyle: "dashed",
            borderColor: error ? colors.error : colors.line,
            backgroundColor: colors.canvas,
            justifyContent: "center",
            alignItems: "center",
            opacity: uploading ? 0.6 : 1,
          }}
          activeOpacity={0.7}
        >
          {uploading ? (
            <View className="items-center">
              <ActivityIndicator size="large" color={colors.ink} />
              <Typography variation="label" className="mt-3" style={{ fontSize: 14 }}>
                Uploading...
              </Typography>
            </View>
          ) : (
            <View className="items-center px-6">
              <View
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: 30,
                  backgroundColor: colors.white,
                  justifyContent: "center",
                  alignItems: "center",
                  marginBottom: 12,
                }}
              >
                <PhotoStackIcon width={32} height={32} color={colors.ink} />
              </View>
              <Typography variation="h2" className="mb-1" style={{ fontSize: 16 }}>
                {value.length > 0
                  ? "Add More Photos"
                  : "Upload Additional Photos"}
              </Typography>
              <Typography variation="body" className="text-center" style={{ color: colors.inkSoft, fontSize: 13 }}>
                {value.length > 0
                  ? `Add ${maxImages - value.length} more`
                  : `Select up to ${maxImages} images`}
              </Typography>
            </View>
          )}
        </TouchableOpacity>
      )}

      {/* Hint - only show when no images uploaded */}
      {hint && !error && value.length === 0 && (
        <Typography variation="caption" className="mt-2" style={{ color: colors.inkSoft }}>
          {hint}
        </Typography>
      )}

      {/* Error Message */}
      {error && (
        <Typography variation="label" className="mt-2" style={{ color: colors.error, fontSize: 13 }}>
          {error}
        </Typography>
      )}
    </View>
  );
};
