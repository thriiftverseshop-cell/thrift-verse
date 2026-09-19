import { LightbulbFillIcon, PhotoStackIcon } from "@/components/icons";
import { ActionModal } from "@/components/ui/ActionModal";
import { Typography } from "@/components/ui/Typography";
import { colors } from "@/constants/tokens";
import React from "react";
import { View } from "react-native";

export interface MorePhotosModalProps {
  visible: boolean;
  categoryName: string;
  minPhotos: number;
  /** Photos on the listing right now, cover included. */
  photoCount: number;
  /** The category's "what to shoot" note, set by admins. */
  guidance?: string | null;
  /** Called once the modal has closed, to open the photo picker. */
  onAddPhotos: () => void;
  onClose: () => void;
}

// iOS can't present the photo picker while this modal is still fading out.
const PICKER_DELAY_MS = 350;

/**
 * Shown when a listing has fewer photos than its category requires.
 * Used by both the Add Product and Edit Product forms.
 */
export function MorePhotosModal({
  visible,
  categoryName,
  minPhotos,
  photoCount,
  guidance,
  onAddPhotos,
  onClose,
}: MorePhotosModalProps) {
  const missing = Math.max(0, minPhotos - photoCount);

  const handleAdd = () => {
    onClose();
    setTimeout(onAddPhotos, PICKER_DELAY_MS);
  };

  return (
    <ActionModal
      visible={visible}
      tone="error"
      icon={<PhotoStackIcon width={28} height={28} color={colors.error} />}
      title="More photos needed"
      description={`${categoryName} listings need at least ${minPhotos} photos. Add ${missing} more to continue.`}
      primaryLabel={missing === 1 ? "Add 1 photo" : `Add ${missing} photos`}
      secondaryLabel="Not now"
      onPrimary={handleAdd}
      onSecondary={onClose}
    >
      <View className="gap-4">
        {/* One segment per required photo */}
        <View className="gap-2">
          <View className="flex-row gap-1.5">
            {Array.from({ length: minPhotos }, (_, i) => (
              <View
                key={i}
                className={`flex-1 h-1.5 rounded-full ${
                  i < photoCount ? "bg-ink" : "bg-status-error-border"
                }`}
              />
            ))}
          </View>
          <View className="flex-row justify-between">
            <Typography variation="caption" className="text-ink-soft">
              {Math.min(photoCount, minPhotos)} of {minPhotos} added
            </Typography>
            <Typography variation="caption" className="text-status-error-text">
              {missing} missing
            </Typography>
          </View>
        </View>

        {!!guidance && (
          <View className="flex-row gap-3 bg-canvas border border-line rounded-2xl p-4">
            <LightbulbFillIcon width={18} height={18} color={colors.amber} />
            <View className="flex-1 gap-1">
              <Typography variation="label" className="text-ink">
                What to shoot
              </Typography>
              <Typography variation="body-sm" className="text-ink-soft">
                {guidance}
              </Typography>
            </View>
          </View>
        )}
      </View>
    </ActionModal>
  );
}
