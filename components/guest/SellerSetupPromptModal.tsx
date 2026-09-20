import { StoreIcon } from "@/components/icons";
import { BlurModal } from "@/components/ui/BlurModal";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

interface SellerSetupPromptModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * Prompts a signed-in user who hasn't completed seller onboarding to set it up
 * before they can use the seller view. Shown when a closet/buyer user tries to
 * switch to "Seller view" via the ViewSwitcher. Routes into the deferred
 * seller-setup flow (signup steps 4 → 5 reused via ?mode=seller-setup).
 */
export const SellerSetupPromptModal: React.FC<SellerSetupPromptModalProps> = ({
  visible,
  onClose,
}) => {
  const router = useRouter();

  const handleSetup = () => {
    onClose();
    router.push("/(auth)/signup-step4?mode=seller-setup");
  };

  return (
    <BlurModal visible={visible} onDismiss={onClose}>
      <Pressable
        className="bg-brand-surface rounded-3xl w-full overflow-hidden"
        onPress={(e) => e.stopPropagation()}
      >
        <View className="px-6 pt-7 pb-6 gap-5">
          {/* Icon badge */}
          <View className="items-center">
            <View
              className="w-16 h-16 rounded-3xl items-center justify-center"
              style={{ backgroundColor: alpha(colors.amber, 0.14) }}
            >
              <StoreIcon width={30} height={30} color={colors.amber} />
            </View>
          </View>

          {/* Title + description */}
          <View className="items-center gap-1.5">
            <Typography
              variation="h4"
              className="text-brand-espresso font-sans-bold text-center"
            >
              Set up selling first
            </Typography>
            <Typography
              variation="body-sm"
              className="text-ui-secondary text-center leading-relaxed"
            >
              Complete your seller profile and payout details to open the seller
              view, list items, and get your store link. It only takes a minute.
            </Typography>
          </View>

          {/* Actions */}
          <View className="gap-3">
            <Button
              label="Set up selling"
              variant="primary"
              fullWidth
              onPress={handleSetup}
            />
            <Button
              label="Not now"
              variant="secondary"
              fullWidth
              onPress={onClose}
            />
          </View>
        </View>
      </Pressable>
    </BlurModal>
  );
};

export default SellerSetupPromptModal;
