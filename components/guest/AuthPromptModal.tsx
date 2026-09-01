import { LockIcon } from "@/components/icons";
import { BlurModal } from "@/components/ui/BlurModal";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { setReturnTo } from "@/lib/auth-return";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, View } from "react-native";
import { colors } from "@/constants/tokens";

interface AuthPromptModalProps {
  visible: boolean;
  /** Headline, e.g. "Sign in to continue". */
  title: string;
  /** Supporting line explaining what signing in unlocks. */
  description: string;
  /** Where to send the user after a successful sign-in (stashed, consumed once). */
  returnTo?: string;
  onClose: () => void;
}

/**
 * Lightweight modal that prompts a guest to sign in when they tap an
 * account-only action (e.g. notifications, switching to seller view). Routes to
 * sign-in/sign-up; mirrors the GuestGate copy but as an in-place popup rather
 * than a full-screen redirect.
 */
export const AuthPromptModal: React.FC<AuthPromptModalProps> = ({
  visible,
  title,
  description,
  returnTo,
  onClose,
}) => {
  const router = useRouter();

  const handleSignIn = () => {
    if (returnTo) {
      // Fire-and-forget; routing to sign-in shouldn't wait on storage.
      setReturnTo(returnTo);
    }
    onClose();
    router.push("/(auth)/signin?reason=guest");
  };

  const handleCreateAccount = () => {
    onClose();
    router.push("/(auth)/signup" as any);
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
            <View className="w-16 h-16 rounded-full bg-brand-beige items-center justify-center">
              <LockIcon width={28} height={28} color={colors.ink} />
            </View>
          </View>

          {/* Title + description */}
          <View className="items-center gap-1.5">
            <Typography
              variation="h4"
              className="text-brand-espresso font-sans-bold text-center"
            >
              {title}
            </Typography>
            <Typography
              variation="body-sm"
              className="text-ui-secondary text-center leading-relaxed"
            >
              {description}
            </Typography>
          </View>

          {/* Actions */}
          <View className="gap-3">
            <Button
              label="Sign In"
              variant="primary"
              fullWidth
              onPress={handleSignIn}
            />
            <Button
              label="Create Account"
              variant="secondary"
              fullWidth
              onPress={handleCreateAccount}
            />
          </View>
        </View>
      </Pressable>
    </BlurModal>
  );
};
