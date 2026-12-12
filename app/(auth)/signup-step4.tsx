import { InfoBox } from "@/components/atoms/InfoBox";
import {
  RHFInput,
  RHFSelect,
  RHFTextarea,
} from "@/components/forms/ReactHookForm";
import AtSignIcon from "@/components/icons/AtSignIcon";
import ForwardIcon from "@/components/icons/ForwardIcon";
import LocationIcon from "@/components/icons/locationIcon";
import { AuthScreenLayout } from "@/components/layouts/AuthScreenLayout";
import { Button } from "@/components/ui/Button/Button";
import { SelectOption } from "@/components/ui/Select/Select";
import { Stepper } from "@/components/ui/Stepper/Stepper";
import { Typography } from "@/components/ui/Typography/Typography";
import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { INPUT_COLORS } from "@/constants/theme";
import { useOnboardingBack } from "@/hooks/useOnboardingBack";
import { useSignupFormRestore } from "@/hooks/useSignupFormRestore";
import { Events, track } from "@/lib/analytics/events";
import { markOnboardingStarted } from "@/lib/analytics/onboarding";
import { previousOnboardingRoute } from "@/lib/onboarding";
import { districtsOfNepal } from "@/lib/constants/districts";
import {
  checkUsernameExists,
  createMissingProfile,
  updateUserProfile,
} from "@/lib/database-helpers";

import { FeatureFlags, useFeatureFlagRaw } from "@/lib/feature-flags";
import { supabase } from "@/lib/supabase";
import {
  SignupStep4FormData,
  signupStep4Schema,
} from "@/lib/validations/signup-step4";
import { fetchUserProfile, loadFromProfile, setFormData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { View } from "react-native";
import { colors } from "@/constants/tokens";

const BIO_MAX_LENGTH = 500;

// Content config based on seller type
const CONTENT = {
  store: {
    stepTitle: "Store Details",
    heading: "Tell us about your store",
    subheading: "Let the community know who you are and what you sell.",
    bioLabel: "STORE BIO",
    bioPlaceholder:
      "Share your thrift story, style aesthetic, and shipping info...",
    bioHint: "Your bio is the first thing buyers see. Share your thrift story!",
    usernameLabel: "STORE USERNAME",
    usernamePlaceholder: "eco-warrior-99",
    buttonLabel: "Next Step",
  },
  closet: {
    stepTitle: "Creator Profile",
    heading: "Create Your Creator Profile",
    subheading: "Tell us about yourself to start selling.",
    bioLabel: "BIO",
    bioPlaceholder:
      "Tell your story, your aesthetic, and what you're selling...",
    bioHint: null,
    usernameLabel: "USERNAME",
    usernamePlaceholder: "yourstorename",
    buttonLabel: "Continue",
  },
};

export default function SignupStep4Screen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const signupState = useAppSelector((state) => state.signup);
  const profile = useAppSelector((state) => state.profile.profile);
  const referralFlag = useFeatureFlagRaw(FeatureFlags.REFERRAL_CODE);

  // "seller-setup" = the deferred flow a closet user enters from the Add Product
  // gate. Same form + write logic as signup, but it must NOT regress signup_step
  // and it returns to the product screen instead of advancing the wizard.
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const isSellerSetup = mode === "seller-setup";

  // A closet starting the deferred seller setup (seller_onboarding_started).
  useEffect(() => {
    if (!isSellerSetup) return;
    track(Events.SELLER_SETUP_STARTED, { seller_type: "closet" });
    void markOnboardingStarted("seller");
  }, [isSellerSetup]);

  // In deferred setup the signup Redux draft is empty — seed it from the existing
  // profile so prefill + change-detection work the same as in the wizard.
  useEffect(() => {
    if (isSellerSetup && profile) {
      dispatch(loadFromProfile(profile));
    }
    // Only on entering setup; loadFromProfile is idempotent for our purposes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSellerSetup]);

  const handleBack = () => {
    if (isSellerSetup) {
      // Deferred setup entered from the product screen — return there.
      router.back();
    } else {
      // Wizard: resume-safe explicit route to the previous step.
      router.replace(previousOnboardingRoute(4));
    }
  };
  useOnboardingBack(handleBack);
  const sellerType = signupState.formData.sellerType || "closet";
  const content = CONTENT[sellerType as "store" | "closet"] || CONTENT.closet;
  const isStore = sellerType === "store";

  const [loading, setLoading] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Form setup with React Hook Form
  const { control, handleSubmit, setError, setValue } =
    useForm<SignupStep4FormData>({
      resolver: yupResolver(signupStep4Schema as any),
      mode: "onBlur",
      defaultValues: {
        username: signupState.formData.username || "",
        bio: signupState.formData.bio || "",
        district: signupState.formData.district || "",
        instagramHandle: signupState.formData.instagramHandle || "",
        storeName: signupState.formData.storeName || "",
        address: signupState.formData.address || "",
        phoneNumber: signupState.formData.phoneNumber || "",
      },
    });

  // Restore form data from Redux when navigating back
  useSignupFormRestore(setValue, signupState.formData, "Step 4");

  // District options for Select
  const districtOptions: SelectOption[] = useMemo(
    () => districtsOfNepal.map((d) => ({ label: d, value: d })),
    [],
  );

  const onSubmit = async (data: SignupStep4FormData) => {
    setLoading(true);
    setGeneralError(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setGeneralError("User not found. Please sign in again.");
        setLoading(false);
        return;
      }

      // Check username uniqueness ONLY if username was changed
      const newUsername = data.username.trim().toLowerCase();
      const oldUsername = signupState.formData.username?.toLowerCase();

      if (newUsername !== oldUsername) {
        const usernameExists = await checkUsernameExists(newUsername);
        if (usernameExists) {
          setError("username", {
            type: "manual",
            message: "This username is already taken",
          });
          setLoading(false);
          return;
        }
      }

      // Ensure profile exists
      const profileResult = await createMissingProfile();
      if (!profileResult.success) {
        setGeneralError("Failed to set up your profile. Please try again.");
        setLoading(false);
        return;
      }

      // Update profile in Supabase - only changed fields
      const updateData: Record<string, any> = {
        userId: user.id,
      };

      // Only include username if it changed (already checked above)
      if (newUsername !== oldUsername) {
        updateData.store_username = newUsername;
      }

      const newBio = data.bio.trim();
      const oldBio = signupState.formData.bio;
      if (newBio !== oldBio) {
        updateData.bio = newBio;
      }

      // Address field - direct profile table field (NOT in seller_data)
      const newAddress = data.address.trim();
      const oldAddress = signupState.formData.address;
      if (newAddress !== oldAddress) {
        updateData.address = newAddress;
      }

      // Phone — stored as 10 digits, +977 is display-only
      const newPhone = data.phoneNumber.trim();
      const oldPhone = signupState.formData.phoneNumber;
      if (newPhone !== oldPhone) {
        updateData.phone_number = newPhone;
      }

      // Build seller_data — always write all fields together to avoid partial
      // overwrites of the JSONB column (a replace, not a merge).
      const newStoreName = data.storeName?.trim() || "";
      const oldStoreName = signupState.formData.storeName || "";
      const newInstagram = data.instagramHandle?.trim() || "";
      const oldInstagram = signupState.formData.instagramHandle || "";

      const hasSellerDataChanges =
        data.district !== signupState.formData.district ||
        newStoreName !== oldStoreName ||
        newInstagram !== oldInstagram;

      if (hasSellerDataChanges) {
        updateData.seller_data = {
          district: data.district,
          store_name: newStoreName,
          instagram_handle: newInstagram,
        };
      }

      // Only update if there are changes
      if (Object.keys(updateData).length > 1) {
        // More than just userId
        const result = await updateUserProfile(updateData as any);

        if (!result.success) {
          setGeneralError("Failed to save your profile. Please try again.");
          setLoading(false);
          return;
        }
      }

      // Advance signup progress in DB — but never regress an already-complete
      // closet user in the deferred setup flow.
      if (!isSellerSetup) {
        await supabase
          .from("profiles")
          .update({ signup_step: 4 })
          .eq("id", user.id);
      }

      // Save to Redux
      dispatch(
        setFormData({
          username: data.username.trim(),
          bio: data.bio.trim(),
          district: data.district,
          address: data.address.trim(),
          instagramHandle: data.instagramHandle?.trim() || "",
          storeName: data.storeName?.trim() || "",
          phoneNumber: data.phoneNumber.trim(),
        }),
      );

      await dispatch(fetchUserProfile(user.id));

      // Seller setup reuses this screen after signup; only signup counts.
      if (!isSellerSetup) track(Events.SIGNUP_STORE_DETAILS_DONE);
      router.push(
        isSellerSetup
          ? "/(auth)/signup-step5?mode=seller-setup"
          : "/(auth)/signup-step5",
      );
    } catch (error) {
      console.error("Error in signup-step4:", error);
      setGeneralError("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthScreenLayout
      showHeader
      headerTitle="Store Details"
      onBack={handleBack}
    >
      {isSellerSetup ? (
        <Stepper title="Seller Details" currentStep={1} totalSteps={2} />
      ) : (
        <Stepper
          title={content.stepTitle}
          currentStep={4}
          totalSteps={referralFlag === true ? 6 : 5}
        />
      )}

      <View className="flex-1">
        <View className="px-6">
          {/* Header */}
          <View className="mb-6">
            <Typography variation="h1" className="text-center py-2">
              {content.heading}
            </Typography>
            <Typography variation="body" className="text-slate-500 text-center">
              {content.subheading}
            </Typography>
          </View>

          {/* General Error */}
          {generalError && <InfoBox type="error" message={generalError} />}

          {/* Store Name - only for store type */}
          {isStore && (
            <View className="mb-4">
              <RHFInput
                control={control}
                name="storeName"
                label="STORE NAME"
                placeholder="e.g. The Vintage Archive, Thrifted Treasures"
              />
            </View>
          )}

          {/* Username / Store Name */}
          <View className="mb-4">
            <RHFInput
              control={control}
              name="username"
              label={content.usernameLabel}
              placeholder={content.usernamePlaceholder}
              autoCapitalize="none"
              autoCorrect={false}
              leftIcon={<AtSignIcon color={INPUT_COLORS.icon} />}
              // rightIcon={<LockIcon />}
            />
          </View>

          {/* Bio */}
          <View className="mb-4">
            <RHFTextarea
              control={control}
              name="bio"
              label={content.bioLabel}
              placeholder={content.bioPlaceholder}
              maxLength={BIO_MAX_LENGTH}
              numberOfLines={4}
              className="min-h-[100px] mb-2"
            />
          </View>

          {content.bioHint && (
            <InfoBox
              type="warning"
              message={content.bioHint}
              className="mb-4"
            />
          )}

          {/* Instagram Handle - only for closet type */}
          {!isStore && (
            <View className="mb-4">
              <RHFInput
                control={control}
                name="instagramHandle"
                label="INSTAGRAM USERNAME"
                placeholder="username"
                autoCapitalize="none"
                autoCorrect={false}
                leftIcon={<AtSignIcon color={INPUT_COLORS.icon} />}
              />
            </View>
          )}

          {/* District Picker */}
          <View className="mb-4">
            <RHFSelect
              control={control}
              name="district"
              label="DISTRICT"
              placeholder={
                isStore ? "Search districts..." : "Select your district"
              }
              options={districtOptions}
              searchable
              leftIcon={<LocationIcon color={INPUT_COLORS.icon} />}
              searchPlaceholder="Search districts..."
            />
          </View>

          {isStore && (
            <Typography variation="caption" className="text-slate-400 mb-4">
              Select the creative neighborhood where your items ship from.
            </Typography>
          )}

          {/* Address */}
          <RHFInput
            control={control}
            name="address"
            label="ADDRESS"
            placeholder="E.g. Tilottama-3, Drivertole"
            autoCapitalize="words"
          />

          {/* Phone Number */}
          <View className="mt-4">
            <RHFInput
              control={control}
              name="phoneNumber"
              label="PHONE NUMBER"
              placeholder="98XXXXXXXX"
              keyboardType="phone-pad"
              maxLength={10}
              autoComplete="tel"
              leftIcon={<PhoneCountryPrefix />}
            />
            <Typography variation="caption" className="text-slate-400 mt-1">
              Please use your WhatsApp number — buyers and our team will reach
              you there about orders.
            </Typography>
          </View>
        </View>
        <View className="px-6 py-10">
          <Button
            label={content.buttonLabel}
            variant="primary"
            onPress={handleSubmit(onSubmit)}
            isLoading={loading}
            disabled={loading}
            fullWidth
            iconPosition="right"
            icon={<ForwardIcon width={20} height={20} color={colors.white} />}
          />
        </View>
      </View>
    </AuthScreenLayout>
  );
}
