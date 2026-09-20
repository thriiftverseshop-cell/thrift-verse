import { Typography } from "@/components/ui/Typography";

import { getProductImageUrl } from "@/lib/storage-helpers";
import { uploadMultipleImages } from "@/lib/upload-helpers";
import * as ImagePicker from "expo-image-picker";
import React, { useState } from "react";
import { AddPhotoIcon, PlusIcon, TrashIcon } from "@/components/icons";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  ScrollView,
  TouchableOpacity,
  View,
} from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface ProductImage {
  uri: string;
  id: string;
}

interface ImageCarouselUploaderProps {
  images: ProductImage[];
  onImagesChange: (images: ProductImage[]) => void;
  maxImages?: number;
  error?: string;
}

const SCREEN_WIDTH = Dimensions.get("window").width;
const IMAGE_WIDTH = SCREEN_WIDTH - 48; // Full width minus padding

export const ImageCarouselUploader: React.FC<ImageCarouselUploaderProps> = ({
  images,
  onImagesChange,
  maxImages = 5,
  error,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [uploading, setUploading] = useState(false);

  const pickImages = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow access to your photo library to add product images."
        );
        return;
      }

      const remainingSlots = maxImages - images.length;
      if (remainingSlots <= 0) {
        Alert.alert("Limit Reached", `You can only upload up to ${maxImages} images.`);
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
        const uploadResults = await uploadMultipleImages(localUris);

        const failedUploads = uploadResults.filter((r) => !r.success);
        if (failedUploads.length > 0) {
          Alert.alert("Upload Error", failedUploads[0].error || "Unknown error");
          setUploading(false);
          return;
        }

        const newImages = uploadResults
          .filter((r) => r.success && r.url)
          .map((r) => ({
            uri: r.url!,
            id: Math.random().toString(36).substring(2, 11),
          }));

        onImagesChange([...images, ...newImages]);
      } catch (uploadError) {
        console.error("Error uploading images:", uploadError);
        Alert.alert(
          "Upload Failed",
          "Failed to upload images to storage. Please try again."
        );
      } finally {
        setUploading(false);
      }
    } catch (error) {
      console.error("Error picking images:", error);
      Alert.alert("Error", "Failed to pick images. Please try again.");
    }
  };

  const removeImage = (id: string) => {
    const newImages = images.filter((img) => img.id !== id);
    onImagesChange(newImages);
    if (activeIndex >= newImages.length && newImages.length > 0) {
      setActiveIndex(newImages.length - 1);
    }
  };

  const handleScroll = (event: any) => {
    const scrollPosition = event.nativeEvent.contentOffset.x;
    const index = Math.round(scrollPosition / IMAGE_WIDTH);
    setActiveIndex(index);
  };

  return (
    <View className="mb-6">
      {/* Label */}
      <View className="flex-row items-center justify-between mb-3">
        <Typography variation="label"
          style={{ fontSize: 13, textTransform: "uppercase", letterSpacing: 0.5 }}
        >
          Product Photos
        </Typography>
        <Typography variation="label"
          style={{ color: images.length >= maxImages ? colors.error : colors.inkSoft, fontSize: 12 }}
        >
          {images.length}/{maxImages}
        </Typography>
      </View>

      {/* Main Image Display / Upload Area */}
      <View
        style={{
          height: IMAGE_WIDTH,
          borderRadius: 24,
          overflow: "hidden",
          marginBottom: 16,
        }}
      >
        {images.length === 0 ? (
          // Empty State - Large Upload Button
          <TouchableOpacity
            onPress={pickImages}
            disabled={uploading}
            style={{
              flex: 1,
              backgroundColor: colors.canvas,
              borderWidth: 3,
              borderStyle: "dashed",
              borderColor: error ? colors.error : colors.line,
              borderRadius: 24,
              justifyContent: "center",
              alignItems: "center",
              opacity: uploading ? 0.6 : 1,
            }}
            activeOpacity={0.7}
          >
            {uploading ? (
              <View className="items-center">
                <ActivityIndicator size="large" color={colors.ink} />
                <Typography variation="label" className="mt-4" style={{ fontSize: 16 }}>
                  Uploading images...
                </Typography>
                <Typography variation="body" className="mt-2" style={{ color: colors.inkSoft, fontSize: 13 }}>
                  Please wait
                </Typography>
              </View>
            ) : (
              <View className="items-center">
                <View
                  style={{
                    width: 80,
                    height: 80,
                    borderRadius: 40,
                    backgroundColor: colors.white,
                    justifyContent: "center",
                    alignItems: "center",
                    marginBottom: 16,
                  }}
                >
                  <AddPhotoIcon width={40} height={40} color={colors.ink} />
                </View>
                <Typography variation="h2" className="mb-2" style={{ fontSize: 18 }}>
                  Add Product Photos
                </Typography>
                <Typography variation="body" className="text-center px-8" style={{ color: colors.inkSoft }}>
                  Upload up to {maxImages} high-quality images
                </Typography>
                <Typography variation="caption" className="mt-2" style={{ color: colors.inkFaint }}>
                  First image will be the cover photo
                </Typography>
              </View>
            )}
          </TouchableOpacity>
        ) : (
          // Carousel Display
          <View style={{ flex: 1 }}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={handleScroll}
              scrollEventThrottle={16}
            >
              {images.map((image) => (
                <View
                  key={image.id}
                  style={{
                    width: IMAGE_WIDTH,
                    height: IMAGE_WIDTH,
                    position: "relative",
                  }}
                >
                  <Image
                    source={{ uri: getProductImageUrl(image.uri) }}
                    style={{
                      width: "100%",
                      height: "100%",
                      borderRadius: 24,
                    }}
                    resizeMode="cover"
                  />
                  {/* Remove Button */}
                  <TouchableOpacity
                    onPress={() => removeImage(image.id)}
                    style={{
                      position: "absolute",
                      top: 16,
                      right: 16,
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      backgroundColor: alpha(colors.white, 0.95),
                      justifyContent: "center",
                      alignItems: "center",
                      shadowColor: colors.ink,
                      shadowOffset: { width: 0, height: 2 },
                      shadowOpacity: 0.1,
                      shadowRadius: 4,
                    }}
                    activeOpacity={0.8}
                  >
                    <TrashIcon width={16} height={16} color={colors.error} />
                  </TouchableOpacity>
                  {/* Cover Badge */}
                  {image.id === images[0].id && (
                    <View
                      style={{
                        position: "absolute",
                        top: 16,
                        left: 16,
                        paddingHorizontal: 12,
                        paddingVertical: 6,
                        borderRadius: 12,
                        backgroundColor: alpha(colors.ink, 0.9),
                      }}
                    >
                      <Typography variation="caption"
                        style={{ color: colors.white, textTransform: "uppercase", letterSpacing: 0.5, fontSize: 11 }}
                      >
                        Cover Photo
                      </Typography>
                    </View>
                  )}
                </View>
              ))}
            </ScrollView>

            {/* Carousel Indicators */}
            <View
              style={{
                position: "absolute",
                bottom: 16,
                left: 0,
                right: 0,
                flexDirection: "row",
                justifyContent: "center",
                gap: 6,
              }}
            >
              {images.map((_, index) => (
                <View
                  key={index}
                  style={{
                    width: index === activeIndex ? 24 : 8,
                    height: 8,
                    borderRadius: 4,
                    backgroundColor:
                      index === activeIndex
                        ? colors.white
                        : alpha(colors.white, 0.5),
                  }}
                />
              ))}
            </View>
          </View>
        )}
      </View>

      {/* Thumbnails & Add More Button */}
      {images.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {images.map((image, index) => (
            <TouchableOpacity
              key={image.id}
              onPress={() => setActiveIndex(index)}
              style={{
                width: 72,
                height: 72,
                borderRadius: 12,
                overflow: "hidden",
                borderWidth: 3,
                borderColor: activeIndex === index ? colors.ink : colors.line,
              }}
              activeOpacity={0.8}
            >
              <Image
                source={{ uri: getProductImageUrl(image.uri) }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
              />
            </TouchableOpacity>
          ))}

          {/* Add More Button */}
          {images.length < maxImages && (
            <TouchableOpacity
              onPress={pickImages}
              disabled={uploading}
              style={{
                width: 72,
                height: 72,
                borderRadius: 12,
                backgroundColor: colors.canvas,
                borderWidth: 2,
                borderStyle: "dashed",
                borderColor: colors.line,
                justifyContent: "center",
                alignItems: "center",
                opacity: uploading ? 0.6 : 1,
              }}
              activeOpacity={0.7}
            >
              {uploading ? (
                <ActivityIndicator size="small" color={colors.ink} />
              ) : (
                <>
                  <PlusIcon width={20} height={20} color={colors.ink} />
                  <Typography variation="caption" className="mt-1" style={{ color: colors.inkSoft, fontSize: 9 }}>
                    Add More
                  </Typography>
                </>
              )}
            </TouchableOpacity>
          )}
        </ScrollView>
      )}

      {/* Error Message */}
      {error && (
        <View className="mt-2">
          <Typography variation="label" style={{ color: colors.error, fontSize: 12 }}>
            {error}
          </Typography>
        </View>
      )}

      {/* Helper Text */}
      {!error && images.length > 0 && (
        <View className="mt-2">
          <Typography variation="caption" style={{ color: colors.inkSoft }}>
            Swipe to reorder images. First image is the cover photo.
          </Typography>
        </View>
      )}
    </View>
  );
};
