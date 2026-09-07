import { Typography } from "@/components/ui/Typography/Typography";
import { alpha, colors } from "@/constants/tokens";
import { Image } from "expo-image";
import React from "react";
import { Pressable, View } from "react-native";

const THUMB = 56;

interface OpenStoreUploadRowProps {
  label: string;
  /** Shown when nothing is attached yet. */
  title: string;
  hint: string;
  /** Icon for the empty state's tile. */
  icon: React.ReactNode;
  /** Local URI or remote URL of the attached file, if any. */
  value?: string | null;
  /** Caption shown beside the thumbnail once a file is attached. */
  filledHint?: string;
  onPress: () => void;
  error?: string;
  /** PDFs have no thumbnail — show the icon in the filled state instead. */
  previewable?: boolean;
}

/**
 * One file row — dashed and quiet while empty, solid and green once filled.
 *
 * A row rather than the app's big `UploadBox`: these steps stack two or three
 * uploads, and three 200pt drop zones would push the submit button off a phone
 * screen. The filled state keeps the row the same height so the form doesn't
 * jump as files land.
 */
export function OpenStoreUploadRow({
  label,
  title,
  hint,
  icon,
  value,
  filledHint,
  onPress,
  error,
  previewable = true,
}: OpenStoreUploadRowProps) {
  const filled = !!value;

  return (
    <View>
      <Typography variation="label" className="text-ink mb-2">
        {label}
      </Typography>

      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={filled ? `Replace ${label}` : title}
        className="flex-row items-center rounded-card p-3 active:opacity-80"
        style={{
          borderWidth: filled ? 1.5 : 1.5,
          borderStyle: filled ? "solid" : "dashed",
          borderColor: error
            ? colors.errorBorder
            : filled
              ? colors.success
              : colors.lineStrong,
          backgroundColor: colors.surface,
        }}
      >
        <View
          className="items-center justify-center mr-4"
          style={{
            width: THUMB,
            height: THUMB,
            borderRadius: 14,
            backgroundColor: alpha(colors.ink, 0.04),
            overflow: "hidden",
          }}
        >
          {filled && previewable ? (
            <Image
              source={{ uri: value! }}
              style={{ width: THUMB, height: THUMB }}
              contentFit="cover"
            />
          ) : (
            icon
          )}
        </View>

        <View className="flex-1">
          <Typography variation="h5" className="text-ink" numberOfLines={1}>
            {filled ? fileNameOf(value!) : title}
          </Typography>
          <Typography
            variation="body-sm"
            className="text-ink-faint font-sans-regular mt-0.5"
          >
            {filled ? (filledHint ?? hint) : hint}
          </Typography>
          {filled ? (
            <Typography
              variation="body-sm"
              className="text-caramel font-sans-bold mt-1"
            >
              Replace
            </Typography>
          ) : null}
        </View>
      </Pressable>

      {error ? (
        <Typography variation="body-sm" className="text-status-error-text mt-2">
          {error}
        </Typography>
      ) : null}
    </View>
  );
}

/** Last path segment, query string stripped — good enough to name a picked file. */
function fileNameOf(uri: string): string {
  const withoutQuery = uri.split("?")[0];
  const name = withoutQuery.split("/").pop() || "attachment";
  return decodeURIComponent(name).slice(0, 40);
}

export default OpenStoreUploadRow;
