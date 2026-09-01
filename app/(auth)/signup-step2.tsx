import { InfoBox } from "@/components/atoms/InfoBox";
import { OTPInput } from "@/components/atoms/OTPInput";
import { ResendCodeSection } from "@/components/atoms/ResendCodeSection";
import ForwardIcon from "@/components/icons/ForwardIcon";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { Button } from "@/components/ui/Button";
import { Stepper } from "@/components/ui/Stepper/Stepper";
import { Typography } from "@/components/ui/Typography/Typography";
import { useToast } from "@/contexts/ToastContext";
import { useOnboardingBack } from "@/hooks/useOnboardingBack";
import { clearSignupDraft, getSignupDraft } from "@/lib/auth/signupDraft";
import { previousOnboardingRoute } from "@/lib/onboarding";
import { checkUsernameExists } from "@/lib/database-helpers";
import { FeatureFlags, useFeatureFlagRaw } from "@/lib/feature-flags";
import { supabase } from "@/lib/supabase";
import { fetchUserProfile, setFormData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, TextInput, View } from "react-native";
import { colors } from "@/constants/tokens";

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
  // Verify-then-create: no account/session exists until the code is verified. The
  // email/name come from Redux during a normal flow, but Redux is in-memory only —
  // after an app kill we rehydrate them from the persisted AsyncStorage draft so the
  // user can resume verifying instead of being stranded. The password is never
  // needed here (verifyOtp only needs email + token).
  const [email, setEmail] = useState(signupState.formData.email || "");
  const [name, setName] = useState(signupState.formData.name || "");
  const [phone, setPhone] = useState(signupState.formData.phoneNumber || "");

  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [timer, setTimer] = useState(60);
  const [canResend, setCanResend] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hydrating, setHydrating] = useState(!signupState.formData.email);

  const inputRefs = useRef<(TextInput | null)[]>([]);
  const autoResentRef = useRef(false);
  // Guards against a double-submit racing the async `loading` state: a fast
  // double-tap can re-enter handleVerifyOtp before the button visually disables,
  // which would push signup-step3 onto the stack twice.
  const verifyingRef = useRef(false);

  // Auto-resend a code when resuming from a persisted draft. An unconfirmed user is
  // purged after 30 min (migration 026); if that happened, drop the stale draft and
  // restart cleanly rather than looping on a dead account.
  const autoResendOnResume = async (emailToUse: string) => {
    if (autoResentRef.current) return;
    autoResentRef.current = true;
    try {
      const { error } = await supabase.auth.resend({
        type: "signup",
        email: emailToUse,
      });
      if (error) {
        const msg = error.message?.toLowerCase() || "";
        const gone =
          msg.includes("not found") ||
          msg.includes("no user") ||
          msg.includes("expired");
        if (gone) {
          await clearSignupDraft();
          dispatch(setFormData({ email: "", password: "" }));
          router.replace("/(auth)/signup-step1");
          return;
        }
        // Rate-limited or transient: leave the screen up; the existing 60s timer
        // lets the user request another code, and their prior code may still work.
        return;
      }
      setTimer(60);
      setCanResend(false);
    } catch {
      // Network hiccup — don't strand the user; they can tap Resend manually.
    }
  };

  // Resume-safe mount: if the in-memory email is gone (app was killed), rehydrate
  // from the persisted draft and send a fresh code. If there's no draft at all,
  // nothing was committed we can resume — go back to step 1.
  useEffect(() => {
    if (email) {
      setHydrating(false);
      return;
    }
    let cancelled = false;
    (async () => {
      const draft = await getSignupDraft();
      if (cancelled) return;
      if (!draft?.email) {
        router.replace("/(auth)/signup-step1");
        return;
      }
      setEmail(draft.email);
      if (draft.name) setName(draft.name);
      if (draft.phone) setPhone(draft.phone);
      dispatch(
        setFormData({
          email: draft.email,
          name: draft.name || name,
          phoneNumber: draft.phone || phone,
        }),
      );
      setHydrating(false);
      // Send one fresh code for the resumed session (guards purge/rate-limit).
      autoResendOnResume(draft.email);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
    // Resume-safe explicit route (back stack may be empty on a resumed session).
    router.replace(previousOnboardingRoute(2));
  };
  useOnboardingBack(handleBack);

  // Typo escape hatch: the user entered an address they don't own (e.g. ...208 vs
  // ...207) and will never receive the code. Drop the draft + in-memory email and
  // return to step 1 to re-enter. The abandoned unconfirmed account self-expires
  // (migration 026), freeing the address for its real owner.
  const handleChangeEmail = async () => {
    await clearSignupDraft();
    dispatch(setFormData({ email: "", password: "" }));
    router.replace("/(auth)/signup-step1");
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

    // Idempotency guard — ignore re-entrant taps while a verify is in flight.
    if (verifyingRef.current) return;
    verifyingRef.current = true;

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
        verifyingRef.current = false;
        return;
      }

      // Email is verified → NOW create the real account (the profile). This is
      // the point at which the account "exists" for the app. Idempotent: if a
      // profile somehow already exists we just continue.
      // Prefer the name Supabase holds on the auth user (set at signUp) so this
      // works even after an app kill wiped the in-memory/draft name.
      const resolvedName =
        data.user.user_metadata?.name || name || signupState.formData.name || "";
      const storeUsername = await buildUniqueStoreUsername(resolvedName);
      const { error: profileError } = await supabase.from("profiles").insert({
        id: data.user.id,
        name: resolvedName,
        store_username: storeUsername,
        signup_step: 2,
        auth_completed: false,
        seller_onboarding_completed: false,
        bio: "",
        profile_image: signupState.formData.profileImage || null,
        currency: "NPR",
        address: "",
        // WhatsApp number from step 1 — saved for every account (buyers too),
        // so it survives even if the user never runs seller setup.
        phone_number: phone || signupState.formData.phoneNumber || null,
      });

      // 23505 = unique_violation → profile already created (resume); not fatal.
      if (profileError && profileError.code !== "23505") {
        console.error("Profile creation error:", profileError);
        setErrorMessage("Failed to create your profile. Please try again.");
        setLoading(false);
        verifyingRef.current = false;
        return;
      }

      // Draft is no longer needed; scrub the persisted draft + in-memory password.
      await clearSignupDraft();
      dispatch(setFormData({ password: "" }));
      await dispatch(fetchUserProfile(data.user.id));

      // Replace (not push): the email is now confirmed, so the OTP screen must not
      // remain in the back stack. Replacing also means a re-entrant call can't
      // stack a second copy of step 3.
      router.replace("/(auth)/signup-step3");
    } catch (error) {
      console.error("Unexpected verification error:", error);
      setErrorMessage("An unexpected error occurred. Please try again.");
      setLoading(false);
      verifyingRef.current = false;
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

  // Rehydrating from the persisted draft after an app kill — show a brief loader
  // instead of a blank screen. If there's no email and we're not hydrating, the
  // mount effect has already redirected to step 1.
  if (!email) {
    return (
      <AuthScreenLayout showHeader headerTitle="Email Verification">
        <View className="flex-1 items-center justify-center">
          {hydrating && <ActivityIndicator size="large" color={colors.amber} />}
        </View>
      </AuthScreenLayout>
    );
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

              {/* Wrong-email escape hatch — for typo'd addresses the user can't
                  receive a code at (e.g. ...208 instead of ...207). */}
              <View className="items-center mt-6">
                <Pressable
                  onPress={handleChangeEmail}
                  disabled={loading}
                  hitSlop={8}
                >
                  <Typography
                    variation="body-sm"
                    className="text-slate-600"
                  >
                    Wrong email?{" "}
                    <Typography
                      variation="body-sm"
                      className="font-sans-semibold text-primary"
                    >
                      Change it
                    </Typography>
                  </Typography>
                </Pressable>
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
            icon={<ForwardIcon width={20} height={20} color={colors.white} />}
            iconPosition="right"
          />
        </View>
      </View>
    </AuthScreenLayout>
  );
}
