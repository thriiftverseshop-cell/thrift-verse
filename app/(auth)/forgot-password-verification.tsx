import { OTPInput } from "@/components/atoms/OTPInput";
import { ResendCodeSection } from "@/components/atoms/ResendCodeSection";
import { BrandHeaderLayout } from "@/components/layouts";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useOtpVerification } from "@/hooks/useOtpVerification";
import { maskEmail } from "@/lib/mask-email";
import { useToast } from "@/contexts/ToastContext";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { Pressable, View } from "react-native";

/** One-off headline scale, matching the rest of the auth flow. */
const TITLE = { fontSize: 32, lineHeight: 38 } as const;

export default function ForgotPasswordVerificationScreen() {
  const router = useRouter();
  const toast = useToast();
  const { verifyOtp, resetPasswordForEmail } = useAuth();
  const { email } = useLocalSearchParams<{ email: string }>();

  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    otp,
    otpCode,
    inputRefs,
    handleOtpChange,
    handleKeyPress,
    resetOtp,
    timer,
    canResend,
    restartTimer,
  } = useOtpVerification({ onChange: () => setErrorMessage(null) });

  const handleVerify = async () => {
    if (otpCode.length !== 6) {
      setErrorMessage("Please enter the complete 6-digit code");
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      const { error } = await verifyOtp(email || "", otpCode);

      if (error) {
        const isExpiredError =
          error.message?.toLowerCase().includes("expired") ||
          error.message?.toLowerCase().includes("invalid");
        setErrorMessage(
          isExpiredError
            ? "That code has expired or isn't right. Tap Resend for a new one."
            : error.message || "Invalid or expired code. Please try again.",
        );
        setLoading(false);
        return;
      }

      toast.success("Verified! Proceeding to password reset.");
      // replace, not push: the code has been consumed. Backing onto this screen
      // would show a spent OTP that can never verify again.
      router.replace({
        pathname: "/(auth)/forgot-password-change",
        params: { email },
      });
    } catch (error) {
      console.error("Error:", error);
      setErrorMessage("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      setErrorMessage("Email not found. Please try again.");
      return;
    }

    setResendLoading(true);
    setErrorMessage(null);

    try {
      const { error } = await resetPasswordForEmail(email);

      if (error) {
        setErrorMessage(
          error.message || "Failed to resend code. Please try again.",
        );
        setResendLoading(false);
        return;
      }

      toast.success("A new verification code has been sent to your email.");
      restartTimer();
      resetOtp();
    } catch (error) {
      console.error("Error:", error);
      setErrorMessage("Failed to resend code. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  if (!email) {
    return null;
  }

  return (
    <BrandHeaderLayout logoSize="sm">
      <View className="px-hero pt-6 flex-1">
        {/* ── Headline ───────────────────────────────────────── */}
        <Typography variation="display" className="text-ink" style={TITLE}>
          Verify your email
        </Typography>

        {/* The address, masked, with a way back to change it. */}
        <View className="flex-row flex-wrap items-center mt-2">
          <Typography variation="body" className="text-ink-soft">
            We emailed a 6-digit code to{" "}
          </Typography>
          <Typography variation="body" className="text-ink font-sans-bold">
            {maskEmail(email)}
          </Typography>
          <Typography variation="body" className="text-ink-soft">
            {" · "}
          </Typography>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="link"
            testID="verification-edit-email"
          >
            <Typography variation="body" className="text-caramel font-sans-bold">
              Edit
            </Typography>
          </Pressable>
        </View>

        {/* ── The six cells ──────────────────────────────────── */}
        <View className="flex-row gap-2.5 mt-7">
          {otp.map((digit, index) => (
            <OTPInput
              key={index}
              value={digit}
              onChangeText={(value) => handleOtpChange(value, index)}
              onKeyPress={(e) => handleKeyPress(e, index)}
              forwardedRef={(ref) => {
                inputRefs.current[index] = ref;
              }}
              hasError={!!errorMessage}
              isFilled={!!digit}
              editable={!loading}
              testID={`verification-otp-${index}`}
            />
          ))}
        </View>

        {errorMessage ? (
          <View className="mt-4 rounded-2xl border border-status-error bg-status-error-bg p-3">
            <Typography variation="body-sm" className="text-status-error">
              {errorMessage}
            </Typography>
          </View>
        ) : null}

        <View className="mt-5">
          <ResendCodeSection
            canResend={canResend}
            timer={timer}
            isLoading={resendLoading}
            onResendPress={handleResend}
          />
        </View>

        <View className="mt-6">
          <Button
            label="Verify"
            size="hero"
            onPress={handleVerify}
            isLoading={loading}
            disabled={loading}
            fullWidth
            testID="verification-submit"
          />
        </View>

        {/* ── Footer ─────────────────────────────────────────── */}
        <Pressable
          className="mt-auto pt-10 flex-row items-center justify-center gap-1"
          onPress={() => router.replace("/(auth)/forgot-password")}
          accessibilityRole="link"
          testID="verification-start-over"
        >
          <Typography variation="body" className="text-ink-soft">
            Wrong account?
          </Typography>
          <Typography variation="body" className="text-caramel font-sans-bold">
            Start over
          </Typography>
        </Pressable>
      </View>
    </BrandHeaderLayout>
  );
}
