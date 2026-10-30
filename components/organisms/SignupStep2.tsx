import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { createUserProfile } from "@/lib/database-helpers";
import { uploadProfileImage } from "@/lib/storage-helpers";
import { supabase } from "@/lib/supabase";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  TextInput,
  type TextInputInstance,
  TouchableOpacity,
  View,
} from "react-native";
import { colors } from "@/constants/tokens";

interface SignupStep2Props {
  email: string;
  name: string;
  username: string;
  address: string;
  profileImage: string | null;
  onNext: () => void;
  onBack: () => void;
}

export const SignupStep2: React.FC<SignupStep2Props> = ({
  email,
  name,
  username,
  address,
  profileImage,
  onNext,
  onBack,
}) => {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);

  const inputRefs = useRef<(TextInputInstance | null)[]>([]);

  // Countdown timer for resend
  useEffect(() => {
    if (timer > 0) {
      const interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setCanResend(true);
    }
  }, [timer]);

  const handleOtpChange = (value: string, index: number) => {
    // Only allow numbers
    if (value && !/^\d+$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    // Handle backspace to go to previous input
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async () => {
    const otpCode = otp.join("");

    if (otpCode.length !== 6) {
      Alert.alert("Invalid Code", "Please enter the complete 6-digit code");
      return;
    }

    setLoading(true);

    try {
      // Use 'signup' type for email confirmation OTP
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type: "signup",
      });

      if (error) {
        console.error("❌ Verification error:", error);
        const isExpiredError =
          error.message?.toLowerCase().includes("expired") ||
          error.message?.toLowerCase().includes("invalid");
        Alert.alert(
          "Verification Failed",
          isExpiredError
            ? "Your verification code has expired or is invalid. Please tap 'Resend Code' to get a new one."
            : error.message || "Invalid or expired code. Please try again.",
        );
        setLoading(false);
        return;
      }

      if (data.user) {
        let profile_image_path: string | null = null;

        // Upload profile image if provided
        if (profileImage) {
          try {
            const uploadResult = await uploadProfileImage(
              data.user.id,
              profileImage,
            );
            if (uploadResult.success && uploadResult.url) {
              profile_image_path = uploadResult.url;
            } else {
              console.error(
                "Failed to upload profile image:",
                uploadResult.error,
              );
              // Continue without profile image - user can update later
            }
          } catch (uploadError) {
            console.error("Error uploading profile image:", uploadError);
            // Continue without profile image - user can update later
          }
        }

        // Create user profile in database
        const profileResult = await createUserProfile({
          userId: data.user.id,
          name,
          store_username: username,
          bio: "",
          profile_image: profile_image_path,
          currency: "NPR",
          address: address,
        });

        if (!profileResult.success) {
          const error = profileResult.error as any;
          const errorMessage = error?.message || error?.toString() || "";
          if (
            errorMessage.toLowerCase().includes("duplicate") ||
            errorMessage.toLowerCase().includes("already exists") ||
            errorMessage.toLowerCase().includes("unique constraint")
          ) {
          } else if (
            (profileResult as any).tableNotFound ||
            error?.code === "PGRST205"
          ) {
            console.error("❌ Failed to create profile:", profileResult.error);
            console.error("⚠️  Profiles table not found!");
            console.error(
              "📝 ACTION REQUIRED: Run the SQL migration in Supabase Dashboard → SQL Editor",
            );
            Alert.alert(
              "Database Setup Required",
              "Profile table not found. Please run the SQL migration in Supabase Dashboard.\n\nCannot complete signup without database setup.",
              [
                {
                  text: "OK",
                  onPress: () => {
                    setLoading(false);
                  },
                },
              ],
            );
            return;
          } else {
            console.error(
              "❌ CRITICAL: Failed to create profile:",
              profileResult.error,
            );
            Alert.alert(
              "Profile Creation Failed",
              `Failed to create your profile. This is required to use the app.\n\nError: ${errorMessage}\n\nPlease try again or contact support.`,
              [
                {
                  text: "OK",
                  onPress: () => {
                    setLoading(false);
                  },
                },
              ],
            );
            return; // STOP - Don't proceed without profile
          }
        } else {
          console.log(
            "✅ Profile created successfully for user:",
            data.user.id,
          );
        }

        // All done! Proceed to next step
        setLoading(false);
        onNext();
      } else {
        console.warn("⚠️  No user in response");
        Alert.alert("Verification Failed", "No user found. Please try again.");
        setLoading(false);
      }
    } catch (error) {
      console.error("💥 Unexpected verification error:", error);
      Alert.alert("Error", "An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    setResendLoading(true);

    try {
      // Resend OTP by calling resend API
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: email,
      });

      if (error) {
        console.error("❌ Resend error:", error);
        Alert.alert(
          "Error",
          error.message || "Failed to resend code. Please try again.",
        );
        setResendLoading(false);
        return;
      }

      Alert.alert(
        "Code Sent",
        "A new verification code has been sent to your email.",
      );

      // Reset timer and clear inputs
      setTimer(60);
      setCanResend(false);
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (error) {
      console.error("💥 Unexpected resend error:", error);
      Alert.alert("Error", "Failed to resend code. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <View className="flex-1">
      {/* OTP Input */}
      <View className="mb-10">
        <View className="flex-row justify-between mb-6">
          {otp.map((digit, index) => (
            <TextInput
              key={index}
              ref={(ref) => {
                inputRefs.current[index] = ref;
              }}
              className="w-[52px] h-[58px] border-[2px] border-transparent bg-canvas rounded-2xl text-center text-[22px] font-sans-bold text-ink"
              style={{
                borderColor: colors.ink,
                backgroundColor: digit ? colors.white : colors.canvas,
              }}
              value={digit}
              onChangeText={(value) => handleOtpChange(value, index)}
              onKeyPress={(e) => handleKeyPress(e, index)}
              keyboardType="number-pad"
              maxLength={1}
              selectTextOnFocus
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
            />
          ))}
        </View>

        {/* Resend Code */}
        <View className="flex-row justify-center items-center mt-2">
          {canResend ? (
            <TouchableOpacity
              onPress={handleResendCode}
              disabled={resendLoading}
            >
              <Typography variation="body-sm" style={{ fontWeight: "600" }}>
                {resendLoading ? "Sending..." : "Resend Code"}
              </Typography>
            </TouchableOpacity>
          ) : (
            <Typography variation="body-sm" style={{ color: colors.inkFaint }}>
              Resend code in {timer}s
            </Typography>
          )}
        </View>
      </View>

      {/* Info */}
      <View className="mb-8 p-5 bg-canvas rounded-2xl border-[2px] border-line">
        <Typography
          variation="body-sm"
          className="leading-6"
          style={{ color: colors.inkSoft }}
        >
          Check your spam folder if you don&apos;t see the email. The code will
          expire in 60 minutes.
        </Typography>
      </View>

      {/* Buttons */}
      <View className="mt-auto">
        <Button
          label="Verify & Continue"
          onPress={handleVerifyOtp}
          isLoading={loading}
          disabled={loading}
          variant="primary"
          fullWidth
          style={{ marginBottom: 16 }}
        />

        <Button
          label="Back"
          onPress={onBack}
          variant="secondary"
          fullWidth
        />
      </View>
    </View>
  );
};
