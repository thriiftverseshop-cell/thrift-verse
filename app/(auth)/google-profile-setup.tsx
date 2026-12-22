import { InfoBox } from "@/components/atoms/InfoBox";
import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { ProfileImagePicker } from "@/components/atoms/ProfileImagePicker";
import { RHFCheckbox, RHFInput } from "@/components/forms/ReactHookForm";
import ForwardIcon from "@/components/icons/ForwardIcon";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Link } from "@/components/ui/Link";
import { Stepper } from "@/components/ui/Stepper/Stepper";
import { Typography } from "@/components/ui/Typography/Typography";
import { useAuth } from "@/contexts/AuthContext";
import {
  checkUsernameExists,
  createUserProfile,
  verifyProfileExists,
} from "@/lib/database-helpers";
import { Events, track } from "@/lib/analytics/events";
import { markOnboardingStarted } from "@/lib/analytics/onboarding";
import { supabase } from "@/lib/supabase";
import { NEPAL_PHONE_MESSAGE, NEPAL_PHONE_REGEX } from "@/lib/validations/signup-step4";
import { fetchUserProfile, setFormData } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { ScrollView, View } from "react-native";
import * as yup from "yup";
import { colors } from "@/constants/tokens";

const schema = yup.object({
  name: yup
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(100, "Name must be less than 100 characters")
    .required("Full name is required"),
  phoneNumber: yup
    .string()
    .trim()
    .matches(NEPAL_PHONE_REGEX, NEPAL_PHONE_MESSAGE)
    .required("Phone number is required"),
  acceptedTerms: yup
    .boolean()
    .oneOf([true], "You must accept the Terms & Conditions to continue")
    .required(),
});

type FormData = yup.InferType<typeof schema>;

export default function GoogleProfileSetupScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, signOut } = useAuth();

  const googleName =
    user?.user_metadata?.full_name || user?.user_metadata?.name || "";
  const googleAvatar = user?.user_metadata?.avatar_url || null;

  const [profileImage, setProfileImage] = useState<string | null>(googleAvatar);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const { control, handleSubmit } = useForm<FormData>({
    resolver: yupResolver(schema),
    mode: "onBlur",
    defaultValues: {
      name: googleName,
      phoneNumber: "",
      acceptedTerms: false,
    },
  });

  // A first Google sign-in with no profile yet lands here, not on step 1.
  useEffect(() => {
    const provider = user?.app_metadata?.provider ?? "google";
    track(Events.SIGNUP_STARTED, { entry_source: provider, method: provider });
    void markOnboardingStarted("signup");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!user) return null;

  const handleBack = async () => {
    await signOut();
    router.replace("/(auth)/signin");
  };

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    setErrorMessage(null);

    try {
      // Guard: if profile already exists (e.g. user navigated back), go to tabs
      const profileExists = await verifyProfileExists(user.id);
      if (profileExists) {
        await dispatch(fetchUserProfile(user.id));
        router.replace("/(tabs)/home");
        return;
      }

      // Derive a placeholder username from email — Step 4 will let user set the real one
      const emailPrefix =
        user.email?.split("@")[0] || `user_${user.id.slice(0, 8)}`;
      let placeholderUsername = emailPrefix
        .toLowerCase()
        .replace(/[^a-z0-9_]/g, "_");

      // Make sure the placeholder is unique (add suffix if taken)
      const isTaken = await checkUsernameExists(placeholderUsername);
      if (isTaken) {
        placeholderUsername = `${placeholderUsername}_${user.id.slice(0, 4)}`;
      }

      // Create the profile with confirmed name and placeholder username
      const result = await createUserProfile({
        userId: user.id,
        name: data.name.trim(),
        store_username: placeholderUsername,
        bio: "",
        profile_image: profileImage,
        currency: "NPR",
        address: "",
        phone_number: data.phoneNumber.trim(),
      });

      if (!result.success) {
        console.error("❌ Failed to create profile:", result.error);
        setErrorMessage("Failed to create your profile. Please try again.");
        setLoading(false);
        return;
      }

      dispatch(
        setFormData({
          name: data.name.trim(),
          profileImage,
          phoneNumber: data.phoneNumber.trim(),
        }),
      );

      // Google users skip OTP; mark step 2 done so resume routing lands on step 3
      await supabase
        .from("profiles")
        .update({ signup_step: 2 })
        .eq("id", user.id);

      track(Events.SIGNUP_OAUTH_PROFILE_DONE);
      router.replace("/(auth)/signup-step3");
    } catch (error) {
      console.error("💥 Error in google-profile-setup:", error);
      setErrorMessage("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreenLayout
      showHeader
      headerTitle="Sign Up"
      showScrollView={false}
      onBack={handleBack}
    >
      <Stepper title="Your Profile" currentStep={1} totalSteps={5} />

      <View className="flex-1">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View className="px-6 pt-4 pb-8">
            {/* Header */}
            <View className="mb-6">
              <Typography variation="h1" className="text-center py-2">
                Welcome to Thriftverse
              </Typography>
              <Typography
                variation="body"
                className="text-slate-500 text-center"
              >
                Confirm your details to get started.
              </Typography>
            </View>

            {/* Profile Image */}
            <View className="mb-6">
              <ProfileImagePicker
                value={profileImage}
                onChange={setProfileImage}
              />
            </View>

            {/* Error */}
            {errorMessage && (
              <InfoBox type="error" message={errorMessage} className="mb-4" />
            )}

            {/* Fields */}
            <View className="gap-4">
              <RHFInput
                control={control}
                name="name"
                label="Full Name"
                placeholder="Enter your full name"
                autoCapitalize="words"
                editable={!loading}
              />

              {/* Email — disabled input, same look as all other fields */}
              <Input
                label="Email Address"
                value={user.email ?? ""}
                variant="disabled"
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
                  editable={!loading}
                />
                <Typography variation="body-sm" className="text-slate-400 mt-1">
                  Please provide a WhatsApp number — we&apos;ll use it to send
                  order confirmations and delivery updates.
                </Typography>
              </View>

              {/* Terms & Conditions */}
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
            </View>
          </View>

          {/* Last in the scroll, sunk to the bottom of a short form. */}
          <View className="mt-auto px-6 py-6">
            <Button
              label="Next Step"
              variant="primary"
              onPress={handleSubmit(onSubmit)}
              isLoading={loading}
              disabled={loading}
              fullWidth
              iconPosition="right"
              icon={<ForwardIcon width={20} height={20} color={colors.white} />}
            />
          </View>
        </ScrollView>
      </View>
    </AuthScreenLayout>
  );
}
