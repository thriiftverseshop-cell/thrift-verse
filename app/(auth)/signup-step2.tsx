import { InfoBox } from "@/components/atoms/InfoBox";
import { OTPInput } from "@/components/atoms/OTPInput";
import { ResendCodeSection } from "@/components/atoms/ResendCodeSection";
import ForwardIcon from "@/components/icons/ForwardIcon";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { Button } from "@/components/ui/Button";
import { Stepper } from "@/components/ui/Stepper/Stepper";
import { Typography } from "@/components/ui/Typography/Typography";
import { useToast } from "@/contexts/ToastContext";
import { clearSignupDraft } from "@/lib/auth/signupDraft";
import { checkUsernameExists } from "@/lib/database-helpers";
import { FeatureFlags, useFeatureFlagRaw } from "@/lib/feature-flags";
import { supabase } from "@/lib/supabase";
import { fetchUserProfile, setFormData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ScrollView, TextInput, View } from "react-native";

// Build a unique placeholder store_username from the user's name. Must satisfy
// the DB constraint store_username ~ '^[a-z0-9]{1,63}$' (lowercase alphanumerics
// only, NO hyphens/underscores) and avoid reserved subdomains. A trailing numeric
// suffix keeps it unique AND ensures it's never a bare reserved word (those are
// plain words). Users pick a real, prettier username later in seller setup.
async function buildUniqueStoreUsername(name: string): Promise<string> {
  const base =
    name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 40) || "user";
  for (let i = 0; i < 25; i++) {
    const suffix = Math.floor(1000 + Math.random() * 9000); // 4 digits
    const candidate = `${base}${suffix}`.slice(0, 63);
    if (!(await checkUsernameExists(candidate))) return candidate;
  }
  return `${base}${Date.now().toString().slice(-6)}`.slice(0, 63);
}

export default function SignupStep2Screen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const signupState = useAppSelector((state) => state.signup);
  const referralFlag = useFeatureFlagRaw(FeatureFlags.REFERRAL_CODE);

  const toast = useToast();
  // Verify-then-create: the draft (email/password/name) lives only in Redux until
  // the code is verified. No account/session exists yet.
  const [email] = useState(signupState.formData.email || "");

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const inputRefs = useRef<(TextInput | null)[]>([]);

  // No draft email means we lost the in-memory state (e.g. app was killed). Send
  // the user back to step 1 to re-enter — nothing was committed server-side.
  useEffect(() => {
    if (!email) {
      router.replace("/(auth)/signup-step1");
    }
  }, []);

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
    if (value && !/^\d+$/.test(value)) return;

    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    setErrorMessage(null);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleBack = () => {
    router.push("/(auth)/signup-step1");
  };

  const handleVerifyOtp = async () => {
    const otpCode = otp.join("");

    if (otpCode.length !== 6) {
      setErrorMessage("Please enter the complete 6-digit code");
      return;
    }

    if (!email) {
      setErrorMessage("Email not found. Please try signing up again.");
      router.push("/(auth)/signin");
      return;
    }

    const { password, name } = signupState.formData;
    if (!password || !name) {
      // Lost the in-memory draft — restart from step 1.
      router.replace("/(auth)/signup-step1");
      return;
    }

    setLoading(true);
    setErrorMessage(null);

    try {
      // Verify the emailed code. On success Supabase confirms the email AND
      // returns a session (the user is now signed in).
      const { data, error } = await supabase.auth.verifyOtp({
        email,
        token: otpCode,
        type: "signup",
      });

      if (error || !data.user) {
        const isExpired =
          error?.message?.toLowerCase().includes("expired") ||
          error?.message?.toLowerCase().includes("invalid");
        setErrorMessage(
          isExpired
            ? "Your verification code has expired or is invalid. Please tap 'Resend Code' to get a new one."
            : error?.message || "Verification failed. Please try again.",
        );
        setLoading(false);
        return;
      }

      // Email is verified → NOW create the real account (the profile). This is
      // the point at which the account "exists" for the app. Idempotent: if a
      // profile somehow already exists we just continue.
      const storeUsername = await buildUniqueStoreUsername(name);
      const { error: profileError } = await supabase.from("profiles").insert({
        id: data.user.id,
        name,
        store_username: storeUsername,
        signup_step: 2,
        auth_completed: false,
        seller_onboarding_completed: false,
        bio: "",
        profile_image: signupState.formData.profileImage || null,
        currency: "NPR",
        address: "",
      });

      // 23505 = unique_violation → profile already created (resume); not fatal.
      if (profileError && profileError.code !== "23505") {
        console.error("Profile creation error:", profileError);
        setErrorMessage("Failed to create your profile. Please try again.");
        setLoading(false);
        return;
      }

      // Draft is no longer needed; scrub the persisted draft + in-memory password.
      await clearSignupDraft();
      dispatch(setFormData({ password: "" }));
      await dispatch(fetchUserProfile(data.user.id));

      router.push("/(auth)/signup-step3");
    } catch (error) {
      console.error("Unexpected verification error:", error);
      setErrorMessage("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!email) {
      setErrorMessage("Email not found. Please try signing up again.");
      return;
    }

    setResendLoading(true);
    setErrorMessage(null);

    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email,
      });

      if (error) {
        setErrorMessage(
          error.message || "Failed to resend code. Please try again.",
        );
        setResendLoading(false);
        return;
      }

      toast.success("A new verification code has been sent to your email.");

      setTimer(60);
      setCanResend(false);
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch (error) {
      console.error("Unexpected resend error:", error);
      setErrorMessage("Failed to resend code. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  if (!email) {
    return null;
  }

  return (
    <AuthScreenLayout
      showHeader
      headerTitle="Email Verification"
      showScrollView={false}
      onBack={handleBack}
    >
      <Stepper title="Verify Email" currentStep={2} totalSteps={referralFlag === true ? 6 : 5} />

      <View className="flex-1">
        <ScrollView
          className="flex-1"
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="px-6 pt-4">
            {/* Header Section */}
            <View className="mb-8">
              <Typography
                variation="h1"
                className="mb-1 font-sans-bold text-slate-900"
              >
                Verify Email
              </Typography>
              <Typography variation="body-sm" className="text-slate-600">
                We&apos;ve sent a 6-digit code to your email. Please enter it
                below to continue.
              </Typography>
              {/* Email Display */}
              <Typography variation="body-sm" className="text-slate-600">
                Code sent to{" "}
                <Typography
                  variation="body-sm"
                  className="font-sans-semibold text-slate-900"
                >
                  {email}
                </Typography>
              </Typography>
            </View>

            {/* Error Message */}
            {errorMessage && (
              <InfoBox message={errorMessage} type="error" className="mb-6" />
            )}

            {/* OTP Input Section */}
            <View className="mb-10">
              <View className="flex-row justify-center gap-3 mb-8">
                {otp.map((digit, index) => (
                  <View key={index} className="w-14 h-16">
                    <OTPInput
                      value={digit}
                      onChangeText={(value) => handleOtpChange(value, index)}
                      onKeyPress={(e) => handleKeyPress(e, index)}
                      forwardedRef={(ref) => {
                        inputRefs.current[index] = ref;
                      }}
                      hasError={!!errorMessage}
                      isFilled={!!digit}
                      editable={!loading}
                    />
                  </View>
                ))}
              </View>

              {/* Resend Code Section */}
              <View className="items-center">
                <ResendCodeSection
                  canResend={canResend}
                  timer={timer}
                  isLoading={resendLoading}
                  onResendPress={handleResendCode}
                />
              </View>
            </View>
          </View>
        </ScrollView>

        {/* Verify Button - Sticky Bottom */}
        <View className="px-6 py-6">
          <Button
            label="Verify"
            variant="primary"
            onPress={handleVerifyOtp}
            isLoading={loading}
            disabled={loading}
            fullWidth
            icon={<ForwardIcon width={20} height={20} color={"#FFFFFF"} />}
            iconPosition="right"
          />
        </View>
      </View>
    </AuthScreenLayout>
  );
}
