import { BlurModal } from "@/components/ui/BlurModal";
import { Button } from "@/components/ui/Button/Button";
import React from "react";
import { Pressable, View } from "react-native";
import { Typography } from "../Typography/Typography";

interface ActionModalProps {
  visible: boolean;
  /** Icon rendered inside the circular badge at the top */
  icon: React.ReactNode;
  /** "error" tints the icon badge red for blocking problems. Defaults to "neutral". */
  tone?: "neutral" | "error";
  title: string;
  description: string;
  primaryLabel: string;
  secondaryLabel: string;
  onPrimary: () => void;
  onSecondary: () => void;
  primaryLoading?: boolean;
  /** Disables the primary button without showing a loading spinner */
  primaryDisabled?: boolean;
  /** Tapping the dim backdrop calls onSecondary by default. Set false to disable. */
  dismissOnBackdrop?: boolean;
  /** Show close button (X icon) in top-right corner. Defaults to true. */
  showCloseButton?: boolean;
  /** Extra content rendered between the description and the action buttons */
  children?: React.ReactNode;
}

/**
 * ActionModal — reusable confirmation / alert modal.
 *
 * Usage:
 * ```tsx
 * <ActionModal
 *   visible={showModal}
 *   icon={<LogoutIcon width={24} height={24} />}
 *   title="Sign Out?"
 *   description="Are you sure you want to sign out of Thriftverse?"
 *   primaryLabel="Sign Out"
 *   secondaryLabel="Stay Logged In"
 *   onPrimary={handleSignOut}
 *   onSecondary={() => setShowModal(false)}
 *   showCloseButton={true}
 * />
 * ```
 */
export function ActionModal({
  visible,
  icon,
  tone = "neutral",
  title,
  description,
  primaryLabel,
  secondaryLabel,
  onPrimary,
  onSecondary,
  primaryLoading = false,
  primaryDisabled = false,
  dismissOnBackdrop = true,
  showCloseButton = true,
  children,
}: ActionModalProps) {
  return (
    <BlurModal
      visible={visible}
      onDismiss={onSecondary}
      showCloseButton={showCloseButton}
      dismissOnBackdrop={dismissOnBackdrop}
    >
      <Pressable
        className="w-full max-w-sm bg-surface rounded-3xl px-6 pt-8 pb-6 gap-6"
        onPress={(e) => e.stopPropagation()}
      >
        <View className="items-center gap-4">
          {/* Icon badge */}
          <View
            className={`w-16 h-16 rounded-full items-center justify-center ${
              tone === "error" ? "bg-status-error-bg" : "bg-canvas-sunk"
            }`}
          >
            {icon}
          </View>

          <View className="gap-2">
            <Typography variation="h2" className="text-ink text-center">
              {title}
            </Typography>
            <Typography variation="body" className="text-ink-soft text-center">
              {description}
            </Typography>
          </View>
        </View>

        {/* Extra content slot */}
        {children}

        <View className="gap-3">
          <Button
            label={primaryLabel}
            variant="primary"
            size="large"
            onPress={onPrimary}
            isLoading={primaryLoading}
            disabled={primaryLoading || primaryDisabled}
            fullWidth
          />
          <Button
            label={secondaryLabel}
            variant="tertiary"
            size="large"
            onPress={onSecondary}
            disabled={primaryLoading}
            fullWidth
          />
        </View>
      </Pressable>
    </BlurModal>
  );
}

export default ActionModal;
