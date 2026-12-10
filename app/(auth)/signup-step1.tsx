import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { ProfileImagePicker } from "@/components/atoms/ProfileImagePicker";
import { RHFCheckbox, RHFInput } from "@/components/forms/ReactHookForm";
import { BrandHeaderLayout } from "@/components/layouts";
import { Button } from "@/components/ui/Button";
import { PasswordField } from "@/components/ui/PasswordField";
import { Typography } from "@/components/ui/Typography/Typography";
import { useOnboardingBack } from "@/hooks/useOnboardingBack";
import { useSignupFormRestore } from "@/hooks/useSignupFormRestore";
import { Events, track } from "@/lib/analytics/events";
import { markOnboardingStarted } from "@/lib/analytics/onboarding";
import { isEmailTaken } from "@/lib/auth/emailAvailability";
import { getSignupDraft, saveSignupDraft } from "@/lib/auth/signupDraft";
import { checkUsernameExists } from "@/lib/database-helpers";
import {
  previousOnboardingRoute,
  resolveOnboardingRoute,
} from "@/lib/onboarding";
import { supabase } from "@/lib/supabase";
import {
  UserDetailsFormData,
  userDetailsSchema,
} from "@/lib/validations/signup-step1";
import { setFormData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { SignupFormData } from "@/store/signupSlice";
import { yupResolver } from "@hookform/resolvers/yup";
import { useIsFocused } from "expo-router/react-navigation";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, View } from "react-native";

type SignupStep1FormData = UserDetailsFormData;

/** One-off headline scale, matching the rest of the auth flow. */
const TITLE = { fontSize: 32, lineHeight: 38 } as const;

export default function SignupStep1Screen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const dispatch = useAppDispatch();
  const signupState = useAppSelector((state) => state.signup);
  const authUser = useAppSelector((state) => state.auth.user);
  const profile = useAppSelector((state) => state.profile.profile);

  // Once the email is verified the account exists (the user is signed in), so
  // email/password can no longer be changed here. If they navigate back to
  // step 1 (e.g. from the role screen), bounce them forward to where they left
  // off instead of showing the fresh signup form.
  //
  // `isFocused` is load-bearing, not a nicety: step 2 is pushed on top, so this
  // screen stays MOUNTED while the user verifies. Without the guard, the sign-in
  // that verifyOtp performs flips `authUser` on here too — and with `profile`
  // not yet fetched it resolves to `profile_incomplete` and replaces the success
  // screen with signup-step3, from a screen the user cannot even see.
  useEffect(() => {
    if (!isFocused || !authUser) return;
    let cancelled = false;

    (async () => {
      const route = resolveOnboardingRoute(profile, authUser);

      if (route.status === "ready") {
        router.replace("/(tabs)/home");
        return;
      }

      if (route.status === "signup_incomplete") {
        const step = route.resumeStep ?? 3;

        // Step 2 verifies a PENDING email. With no draft it has nothing to
        // verify and replaces itself back to this screen — which used to
        // ping-pong forever, remounting step 1 on every lap. Only hand off when
        // there is a real signup to resume; otherwise stay here and let them
        // re-enter their details.
        if (step === 2) {
          const draft = await getSignupDraft();
          if (cancelled || !draft?.email) return;
        }

        router.replace(`/(auth)/signup-step${step}` as any);
        return;
      }

      router.replace("/(auth)/signup-step3");
    })();

    return () => {
      cancelled = true;
    };
  }, [isFocused, authUser, profile, router]);

  // Once per visit, and only for a fresh signup — a signed-in user landing here
  // is a resume that the effect above bounces forward.
  useEffect(() => {
    if (!authUser) {
      track(Events.SIGNUP_STARTED, { entry_source: "email", method: "email" });
      void markOnboardingStarted("signup");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBack = () => {
    // Resume-safe: route explicitly to sign-in rather than router.back(), which is
    // a no-op when step 1 was entered via router.replace (fresh launch / resume).
    router.replace(previousOnboardingRoute(1));
  };
  useOnboardingBack(handleBack);

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Verify-then-create: no account exists until the emailed code is verified, so
  // step 1 is always "fresh" — the email and password are fully editable. Going
  // back from step 2 to fix a typo'd email just sends a new code, with nothing
  // committed server-side to collide with.

  const {
    control,
    handleSubmit,
    clearErrors,
    watch,
    setValue,
    setError,
  } = useForm<SignupStep1FormData>({
    resolver: yupResolver(userDetailsSchema as any),
    mode: "onBlur",
    defaultValues: {
      profileImage: signupState.formData.profileImage || "",
      name: signupState.formData.name || "",
      username: signupState.formData.username || "",
      phoneNumber: signupState.formData.phoneNumber || "",
      email: signupState.formData.email || "",
      password: "", // Never restore password - it's transient
      confirmPassword: "",
      acceptedTerms: false,
    },
  });

  const password = watch("password");
  const profileImage = watch("profileImage");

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
      const username = data.username.trim().toLowerCase();
      const phoneNumber = data.phoneNumber.trim();

      // The username becomes the closet's subdomain, so claim it before the
      // account exists — finding out it is taken three steps later is worse.
      if (await checkUsernameExists(username)) {
        track(Events.SIGNUP_USERNAME_TAKEN);
        setError("username", {
          message: "That username is taken. Try another.",
        });
        return;
      }

      // Ask outright whether the address is taken. signUp() below cannot be
      // trusted to tell us: with email-enumeration protection on it returns a
      // fake user for an existing account, mails nothing, and the wizard walks
      // on to an OTP screen where no code ever arrives. Answering here puts the
      // message on the field they typed it into.
      if (await isEmailTaken(email)) {
        track(Events.SIGNUP_EMAIL_TAKEN);
        setError("email", {
          message: "That email already has an account.",
        });
        setErrorMessage(
          "This email is already registered. Sign in instead, or use “Forgot password” if you can't get in.",
        );
        return;
      }

      // Verify-then-create: signUp emails Supabase's own 6-digit code and creates
      // an UNCONFIRMED auth user (no session yet). We do NOT create the profile
      // here — that happens in step 2 after the code is verified, so the real
      // account only exists post-verification. The email field is never locked,
      // so a typo is fixed by going back and re-submitting a different email.
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password: data.password,
        options: { data: { name, username } },
      });

      // Empty identities means this email already belongs to an account.
      if (authData?.user && authData.user.identities?.length === 0) {
        track(Events.SIGNUP_EMAIL_TAKEN);
        setErrorMessage("This email is already registered. Please sign in.");
        return;
      }

      if (authError) {
        track(Events.SIGNUP_CODE_SEND_FAILED);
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
        username,
        address: "",
        profileImage: data.profileImage,
        sellerType: "",
        bio: "",
        district: "",
        instagramHandle: "",
        storeName: "",
        referralCode: "",
        phoneNumber,
      };
      dispatch(setFormData(formData));

      track(Events.SIGNUP_DETAILS_DONE);
      router.push("/(auth)/signup-step2");
    } catch (error) {
      console.error("Unexpected signup error:", error);
      setErrorMessage("An unexpected error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <BrandHeaderLayout logoSize="sm" onBack={handleBack}>
      <View className="px-hero pt-6 flex-1">
        {/* ── Headline ───────────────────────────────────────── */}
        <Typography variation="display" className="text-ink" style={TITLE}>
          Create your closet
        </Typography>
        <Typography variation="body" className="text-ink-soft mt-2">
          One account for buying, saving, and selling.
        </Typography>

        {/* ── Profile photo (optional) ───────────────────────── */}
        <View className="mt-6">
          <ProfileImagePicker
            layout="row"
            value={profileImage || null}
            onChange={(uri) =>
              setValue("profileImage", uri ?? "", { shouldDirty: true })
            }
            name={watch("name") || "User"}
          />
        </View>

        {/* ── Fields ─────────────────────────────────────────── */}
        <View className="mt-6 gap-4">
          <RHFInput
            control={control}
            name="name"
            label="Full name"
            placeholder="Nikhil Pantha"
            autoCapitalize="words"
            autoComplete="name"
            editable={!loading}
          />

          <RHFInput
            control={control}
            name="username"
            label="Username"
            placeholder="@nikhil"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            editable={!loading}
          />

          <View>
            <RHFInput
              control={control}
              name="phoneNumber"
              label="Phone number"
              placeholder="98XXXXXXXX"
              keyboardType="phone-pad"
              maxLength={10}
              autoComplete="tel"
              leftIcon={<PhoneCountryPrefix />}
              editable={!loading}
            />
            <Typography variation="caption" className="text-ink-soft mt-2">
              Please use your WhatsApp number — we&apos;ll reach you there about
              orders and delivery.
            </Typography>
          </View>

          <RHFInput
            control={control}
            name="email"
            label="Email"
            placeholder="you@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            editable={!loading}
          />

          <PasswordField
            control={control}
            name="password"
            label="Password"
            placeholder="At least 8 characters"
            editable={!loading}
          />

          <PasswordField
            control={control}
            name="confirmPassword"
            label="Confirm password"
            placeholder="Re-enter your password"
            editable={!loading}
          />

          {/* ── Terms ────────────────────────────────────────── */}
          <RHFCheckbox
            control={control}
            name="acceptedTerms"
            disabled={loading}
            containerClassName="flex-row items-center gap-2"
            label={
              // Plain Typography, not <Link> — Link forces
              // allowFontScaling={false} and numberOfLines={1}, so at any
              // device text scale its label drifts out of size with the
              // surrounding copy. Same element, same props, same size.
              <View className="flex-row flex-wrap items-center gap-1">
                <Typography variation="body" className="text-ink-soft">
                  I agree to the
                </Typography>
                <Pressable onPress={() => router.push("/policies/terms")}>
                  <Typography
                    variation="body"
                    className="text-ink font-sans-regular underline"
                  >
                    Terms
                  </Typography>
                </Pressable>
                <Typography variation="body" className="text-ink-soft">
                  and
                </Typography>
                <Pressable onPress={() => router.push("/policies/privacy")}>
                  <Typography
                    variation="body"
                    className="text-ink font-sans-regular underline"
                  >
                    Privacy Policy
                  </Typography>
                </Pressable>
              </View>
            }
          />

          {errorMessage ? (
            <View className="rounded-2xl border border-status-error bg-status-error-bg p-3">
              <Typography variation="body-sm" className="text-status-error">
                {errorMessage}
              </Typography>
            </View>
          ) : null}

          <Button
            label="Create account"
            size="hero"
            onPress={handleSubmit(onSubmit)}
            isLoading={loading}
            disabled={loading}
            fullWidth
            testID="signup-create-account"
          />
        </View>

        {/* ── Footer ─────────────────────────────────────────── */}
        <Pressable
          className="mt-auto pt-8 pb-2 flex-row items-center justify-center gap-1"
          onPress={() => router.replace("/(auth)/signin")}
          accessibilityRole="link"
          testID="signup-sign-in"
        >
          <Typography variation="body" className="text-ink-soft">
            Already have an account?
          </Typography>
          <Typography variation="body" className="text-caramel font-sans-bold">
            Sign in
          </Typography>
        </Pressable>
      </View>
    </BrandHeaderLayout>
  );
}
