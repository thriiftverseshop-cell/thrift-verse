import { Typography } from "@/components/ui/Typography";
import React from "react";
import { Image, ScrollView, TouchableOpacity, View } from "react-native";
import AddCameraIcon from "../icons/AddCameraIcon";
import PlusIcon from "../icons/PlusIcon";
import { XIcon } from "@/components/icons";
import { alpha, colors } from "@/constants/tokens";

export interface PhotoCarouselProps {
  coverUri: string | null;
  additionalUris: string[];
  onPickCover: () => void;
  onPickAdditional: () => void;
  onRemoveCover: () => void;
  onRemoveAdditional: (index: number) => void;
  coverError?: string;
  maxAdditional?: number;
}

const SLOT_WIDTH = 176;
const SLOT_HEIGHT = SLOT_WIDTH * (5 / 4);

const RemoveButton = ({ onPress }: { onPress: () => void }) => (
  <TouchableOpacity
    onPress={onPress}
    activeOpacity={0.8}
    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
    style={{
      position: "absolute",
      top: 8,
      right: 8,
      width: 28,
      height: 28,
      borderRadius: 14,
      backgroundColor: alpha(colors.ink, 0.55),
      alignItems: "center",
      justifyContent: "center",
    }}
  >
    <XIcon width={12} height={12} color={colors.white} />
  </TouchableOpacity>
);

export function PhotoCarousel({
  coverUri,
  additionalUris,
  onPickCover,
  onPickAdditional,
  onRemoveCover,
  onRemoveAdditional,
  coverError,
  maxAdditional = 5,
}: PhotoCarouselProps) {
  return (
    <View className="py-5">
      <View className="flex-row justify-between items-center px-5 mb-3">
        <Typography
          variation="label"
          style={{ color: colors.ink, fontWeight: "600" }}
        >
          Upload Photos
        </Typography>
        <Typography variation="caption" style={{ color: colors.inkFaint }}>
          Up to {maxAdditional + 1} images
        </Typography>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, gap: 12 }}
      >
        {/* Cover slot */}
        <TouchableOpacity
          onPress={onPickCover}
          activeOpacity={0.8}
          style={[
            {
              width: SLOT_WIDTH,
              height: SLOT_HEIGHT,
              borderRadius: 16,
              overflow: "hidden",
            },
            !coverUri && {
              borderWidth: 2,
              borderStyle: "dashed",
              borderColor: coverError ? colors.error : alpha(colors.ink, 0.2),
              backgroundColor: coverError ? colors.errorFill : alpha(colors.ink, 0.04),
            },
          ]}
        >
          {coverUri ? (
            <>
              <Image
                source={{ uri: coverUri }}
                style={{ width: "100%", height: "100%" }}
                resizeMode="cover"
              />
              <RemoveButton onPress={onRemoveCover} />
            </>
          ) : (
            <View
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
              }}
            >
              <AddCameraIcon
                width={36}
                height={36}
                color={coverError ? colors.error : alpha(colors.ink, 0.35)}
              />
              <Typography
                variation="caption"
                style={{
                  color: coverError ? colors.error : alpha(colors.ink, 0.5),
                  fontWeight: "500",
                }}
              >
                {coverError ? "Required" : "Main Image"}
              </Typography>
            </View>
          )}
        </TouchableOpacity>

        {/* Filled additional slots */}
        {additionalUris.map((uri, index) => (
          <View
            key={index}
            style={{
              width: SLOT_WIDTH,
              height: SLOT_HEIGHT,
              borderRadius: 16,
              overflow: "hidden",
            }}
          >
            <Image
              source={{ uri }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
            <RemoveButton onPress={() => onRemoveAdditional(index)} />
          </View>
        ))}

        {/* Add more slot */}
        {additionalUris.length < maxAdditional && (
          <TouchableOpacity
            onPress={onPickAdditional}
            activeOpacity={0.8}
            style={{
              width: SLOT_WIDTH,
              height: SLOT_HEIGHT,
              borderRadius: 16,
              borderWidth: 2,
              borderStyle: "dashed",
              borderColor: alpha(colors.ink, 0.2),
              backgroundColor: alpha(colors.ink, 0.04),
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <PlusIcon width={28} height={28} color={alpha(colors.ink, 0.35)} />
          </TouchableOpacity>
        )}
      </ScrollView>

      {coverError && (
        <Typography
          variation="caption"
          style={{ color: colors.error, paddingHorizontal: 20, marginTop: 6 }}
        >
          {coverError}
        </Typography>
      )}
    </View>
  );
}
