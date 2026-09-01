import { Typography } from "@/components/ui/Typography/Typography";
import React from "react";
import { Pressable, View } from "react-native";

interface ResendCodeSectionProps {
  canResend: boolean;
  timer: number;
  isLoading: boolean;
  onResendPress: () => void;
}

/**
 * "Didn't get it? Resend in 0:24" — one line, per the v2.1 mocks.
 *
 * Resend is caramel and live once the timer runs out; until then it sits in
 * ink-faint next to the countdown so the wait reads as the reason it's inert.
 */
export const ResendCodeSection: React.FC<ResendCodeSectionProps> = ({
  canResend,
  timer,
  isLoading,
  onResendPress,
}) => {
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  return (
    <View className="flex-row items-center justify-center gap-1">
      <Typography variation="body" className="text-ink-soft">
        Didn&apos;t get it?
      </Typography>

      {canResend ? (
        <Pressable
          onPress={onResendPress}
          disabled={isLoading}
          accessibilityRole="button"
          testID="otp-resend"
        >
          <Typography variation="body" className="text-caramel font-sans-bold">
            {isLoading ? "Sending…" : "Resend"}
          </Typography>
        </Pressable>
      ) : (
        <>
          <Typography variation="body" className="text-ink-faint font-sans-bold">
            Resend
          </Typography>
          <Typography variation="body" className="text-ink-soft">
            in {formatTime(timer)}
          </Typography>
        </>
      )}
    </View>
  );
};
