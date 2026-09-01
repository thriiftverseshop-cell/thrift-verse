import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { ProfileImagePicker } from "@/components/atoms/ProfileImagePicker";
import { RHFCheckbox, RHFInput } from "@/components/forms/ReactHookForm";
import EyeCloseIcon from "@/components/icons/EyeCloseIcon";
import EyeIcon from "@/components/icons/EyeIcon";
import ForwardIcon from "@/components/icons/ForwardIcon";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { Button } from "@/components/ui/Button";
import { Link } from "@/components/ui/Link/Link";
import { Stepper } from "@/components/ui/Stepper/Stepper";
import { Typography } from "@/components/ui/Typography/Typography";
import { getSignupDraft, saveSignupDraft } from "@/lib/auth/signupDraft";
import { useSignupFormRestore } from "@/hooks/useSignupFormRestore";
import { FeatureFlags, useFeatureFlagRaw } from "@/lib/feature-flags";
import { previousOnboardingRoute, resolveOnboardingRoute } from "@/lib/onboarding";
import { useOnboardingBack } from "@/hooks/useOnboardingBack";
import { supabase } from "@/lib/supabase";
import {
  UserDetailsFormData,
  userDetailsSchema,
} from "@/lib/validations/signup-step1";
import { setFormData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { SignupFormData } from "@/store/signupSlice";
import { yupResolver } from "@hookform/resolvers/yup";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, ScrollView, View } from "react-native";
import { colors } from "@/constants/tokens";

// Use the full schema from validations
type SignupStep1FormData = UserDetailsFormData;

// Password strength checker
const getPasswordStrength = (
  password: string,
): { score: number; label: string; color: string } => {
  if (!password) return { score: 0, label: "", color: "" };

  let score = 0;
  if (password.length >= 8) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z\d]/.test(password)) score++;

  if (score === 0) return { score: 0, label: "", color: "" };
  if (score === 1) return { score: 1, label: "Weak", color: colors.error };
  if (score === 2) return { score: 2, label: "Fair", color: colors.warning };
  if (score === 3) return { score: 3, label: "Good", color: colors.success };
  return { score: 4, label: "Strong", color: colors.successDeep };
};

export default function SignupStep1Screen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const signupState = useAppSelector((state) => state.signup);
  const authUser = useAppSelector((state) => state.auth.user);
  const profile = useAppSelector((state) => state.profile.profile);
  const referralFlag = useFeatureFlagRaw(FeatureFlags.REFERRAL_CODE);

  // Once the email is verified the account exists (the user is signed in), so
  // email/password can no longer be changed here. If they navigate back to
  // step 1 (e.g. from the role screen), bounce them forward to where they left
  // off instead of showing the fresh signup form.
  useEffect(() => {
    if (!authUser) return;
    const route = resolveOnboardingRoute(profile, authUser);
    if (route.status === "ready") {
      router.replace("/(tabs)/home");
    } else if (route.status === "signup_incomplete") {
      router.replace(`/(auth)/signup-step${route.resumeStep ?? 3}` as any);
    } else {
      router.replace("/(auth)/signup-step3");
    }
  }, [authUser, profile, router]);

  const handleBack = () => {
    // Resume-safe: route explicitly to sign-in rather than router.back(), which is
    // a no-op when step 1 was entered via router.replace (fresh launch / resume).
    router.replace(previousOnboardingRoute(1));
  };
  useOnboardingBack(handleBack);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [profileImage, setProfileImage] = useState<string | null>(
    signupState.formData.profileImage || null,
  );

  // Verify-then-create: no account exists until the emailed code is verified, so
  // step 1 is always "fresh" — the email and password are fully editable. Going
  // back from step 2 to fix a typo'd email just sends a new code, with nothing
  // committed server-side to collide with.

  const { control, handleSubmit, clearErrors, watch, setValue } =
    useForm<SignupStep1FormData>({
      resolver: yupResolver(userDetailsSchema as any),
      mode: "onBlur",
      defaultValues: {
        name: signupState.formData.name || "",
        email: signupState.formData.email || "",
        phoneNumber: signupState.formData.phoneNumber || "",
        password: "", // Never restore password - it's transient
        confirmPassword: "",
        acceptedTerms: false,
      },
    });

  const password = watch("password");
  const passwordStrength = getPasswordStrength(password);

  // Restore form data from Redux when navigating back (name only, not email/password)
  useSignupFormRestore(setValue, signupState.formData, "Step 1");

  // Prefill name/email from the persisted draft on a fresh launch (Redux is
  // in-memory only, so after an app restart it's the AsyncStorage draft that
  // keeps the fields populated). Never prefill the password.
  useEffect(() => {
    if (signupState.formData.name || signupState.formData.email) return;
    getSignupDraft().then((draft) => {
      if (!draft) return;
      if (draft.name) setValue("name", draft.name, { shouldDirty: false });
      if (draft.email) setValue("email", draft.email, { shouldDirty: false });
      if (draft.phone)
        setValue("phoneNumber", draft.phone, { shouldDirty: false });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (password) {
      clearErrors("password");
    }
  }, [clearErrors, password]);

  const onSubmit = async (data: SignupStep1FormData) => {
    setLoading(true);
    setErrorMessage(null);

    try {
      const email = data.email.trim().toLowerCase();
      const name = data.name.trim();
      const phoneNumber = data.phoneNumber.trim();

      // Verify-then-create: signUp emails Supabase's own 6-digit code and creates
      // an UNCONFIRMED auth user (no session yet). We do NOT create the profile
      // here — that happens in step 2 after the code is verified, so the real
      // account only exists post-verification. The email field is never locked,
      // so a typo is fixed by going back and re-submitting a different email.
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password: data.password,
        options: { data: { name } },
      });

      // Empty identities means this email already belongs to an account.
      if (authData?.user && authData.user.identities?.length === 0) {
        setErrorMessage("This email is already registered. Please sign in.");
        return;
      }

      if (authError) {
        const message = authError.message || "Failed to send verification code";
        setErrorMessage(message);
        return;
      }

      // Persist the draft so step 2 + back-navigation can prefill (name/email
      // only; never the password). Also keep it in Redux for the wizard.
      await saveSignupDraft({ name, email, phone: phoneNumber });

      const formData: SignupFormData = {
        name,
        email,
        password: data.password,
        username: "",
        address: "",
        profileImage: profileImage,
        sellerType: "",
        bio: "",
        district: "",
        instagramHandle: "",
        storeName: "",
        referralCode: "",
        phoneNumber,
      };
      dispatch(setFormData(formData));

      router.push("/(auth)/signup-step2");
    } catch (error) {
      console.error("Unexpected signup error:", error);
      setErrorMessage("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreenLayout
      showHeader
      headerTitle="Basic Info"
      headerAlignment="center"
      showScrollView={false}
      onBack={handleBack}
    >
      <Stepper title="User Details" currentStep={1} totalSteps={referralFlag === true ? 6 : 5} />

      <ScrollView
        className="flex-1"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View className="px-6 pt-4 pb-8">
          {/* Profile Image */}
          <View className="mb-6">
            <ProfileImagePicker
              value={profileImage}
              onChange={setProfileImage}
            />
          </View>

          {/* Form Fields */}
          <View className="gap-4">
            {/* Full Name */}
            <RHFInput
              control={control}
              name="name"
              label="Full Name"
              placeholder="Enter your full name"
              autoCapitalize="words"
            />

            {/* Email */}
            <RHFInput
              control={control}
              name="email"
              label="Email Address"
              placeholder="example@thriftverse.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />

            {/* Phone (WhatsApp) */}
            <View>
              <RHFInput
                control={control}
                name="phoneNumber"
                label="Phone Number"
                placeholder="98XXXXXXXX"
                keyboardType="phone-pad"
                maxLength={10}
                autoComplete="tel"
                leftIcon={<PhoneCountryPrefix />}
              />
              <Typography variation="caption" className="text-slate-400 mt-1">
                Please use your WhatsApp number — we&apos;ll reach you there for
                order updates.
              </Typography>
            </View>

            {/* Password */}
            {(
              <View>
                <RHFInput
                  control={control}
                  name="password"
                  label="Password"
                  placeholder="Create a strong password"
                  secureTextEntry={!showPassword}
                  rightIcon={
                    <Pressable
                      onPress={() => setShowPassword(!showPassword)}
                      className="p-1"
                    >
                      {showPassword ? (
                        <EyeIcon width={20} height={20} />
                      ) : (
                        <EyeCloseIcon width={20} height={20} />
                      )}
                    </Pressable>
                  }
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                {/* Password Strength Indicator */}
                {watch("password") && (
                  <View className="mt-2">
                    <Typography
                      variation="caption"
                      className="text-slate-600 mb-1"
                    >
                      Password strength:{" "}
                      <Typography
                        variation="caption"
                        className="font-bold"
                        style={{ color: passwordStrength.color }}
                      >
                        {passwordStrength.label}
                      </Typography>
                    </Typography>
                    <View className="flex-row gap-1 h-1">
                      {[0, 1, 2, 3].map((index) => (
                        <View
                          key={index}
                          className="flex-1 bg-slate-300 rounded-full"
                          style={{
                            backgroundColor:
                              index < passwordStrength.score
                                ? passwordStrength.color
                                : colors.lineStrong,
                          }}
                        />
                      ))}
                    </View>
                  </View>
                )}
              </View>
            )}

            {/* Confirm Password */}
            {(
              <RHFInput
                control={control}
                name="confirmPassword"
                label="Confirm Password"
                placeholder="Re-enter your password"
                secureTextEntry={!showConfirmPassword}
                rightIcon={
                  <Pressable
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="p-1"
                  >
                    {showConfirmPassword ? (
                      <EyeIcon width={20} height={20} />
                    ) : (
                      <EyeCloseIcon width={20} height={20} />
                    )}
                  </Pressable>
                }
                autoCapitalize="none"
                autoCorrect={false}
              />
            )}

            {/* Terms & Conditions */}
            {(
              <RHFCheckbox
                control={control}
                name="acceptedTerms"
                label={
                  <View className="flex-row flex-wrap gap-1">
                    <Typography variation="body" className="text-slate-600">
                      I accept the
                    </Typography>
                    <Link
                      label="Terms & Conditions"
                      href="/policies/terms"
                      type="internal"
                      underline
                      variant="primary"
                      typographyVariation="body-sm"
                    />
                    <Typography variation="body" className="text-slate-600">
                      and
                    </Typography>
                    <Link
                      label="Privacy Policy"
                      href="/policies/privacy"
                      type="internal"
                      underline
                      variant="primary"
                      typographyVariation="body-sm"
                    />
                  </View>
                }
              />
            )}

            {/* Error Message */}
            {errorMessage && (
              <View className="p-3 bg-red-50 rounded-lg border border-red-200">
                <Typography variation="body-sm" className="text-red-600">
                  {errorMessage}
                </Typography>
              </View>
            )}

            {/* Next Step Button */}
            <View className="mt-10">
              <Button
                label="Next Step"
                variant="primary"
                onPress={handleSubmit(onSubmit)}
                isLoading={loading}
                fullWidth
                iconPosition="right"
                icon={<ForwardIcon width={20} height={20} color={colors.white} />}
              />
            </View>
          </View>

          <View className="flex-row items-center justify-center px-6 py-8 gap-1">
            <Typography
              variation="body"
              className="text-slate-600 dark:text-slate-400"
            >
              Already have an account?
            </Typography>
            <Link
              label="Log In"
              href="/(auth)/signin"
              variant="primary"
              underline={false}
              className="font-sans-bold text-brand-tan"
            />
          </View>
        </View>
      </ScrollView>
    </AuthScreenLayout>
  );
}
