import { PhoneCountryPrefix } from "@/components/atoms/PhoneCountryPrefix";
import { ProfileImagePicker } from "@/components/atoms/ProfileImagePicker";
import { RHFCheckbox, RHFInput } from "@/components/forms/ReactHookForm";
import EyeCloseIcon from "@/components/icons/EyeCloseIcon";
import EyeIcon from "@/components/icons/EyeIcon";
import {
  OpenStoreStepLayout,
  StoreUsernameField,
  type UsernameStatus,
} from "@/components/open-store";
import { INPUT_COLORS } from "@/constants/theme";
import { track } from "@/lib/analytics/events";
import { isEmailTaken } from "@/lib/auth/emailAvailability";
import { checkUsernameExists } from "@/lib/database-helpers";
import {
  getStoreSignupDraft,
  patchStoreSignupDraft,
} from "@/lib/open-store-draft";
import {
  OpenStoreCreateForm,
  openStoreCreateSchema,
} from "@/lib/validations/open-store";
import { resolveOpenStoreResume } from "@/lib/open-store";
import { supabase } from "@/lib/supabase";
import { useAppSelector } from "@/store/hooks";
import { useIsFocused } from "expo-router/react-navigation";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { Pressable, View } from "react-native";
import { Typography } from "@/components/ui/Typography/Typography";

/** Debounce before the form is written to the resume draft. */
const AUTOSAVE_MS = 600;

/**
 * Open Store — step 1/5: the store, and the account behind it.
 *
 * Verify-then-create, matching the closet wizard: `signUp` emails a 6-digit code
 * and leaves an UNCONFIRMED auth user with no session. No profile row is written
 * here — the account only exists once step 2 verifies the code. That is why the
 * email stays fully editable: a typo is fixed by going back, with nothing
 * committed server-side to collide with.
 *
 * There is no "full name" field. A store's name IS its name, so the store name
 * becomes `profiles.name` and the whole screen stays about the shop.
 */
export default function OpenStoreCreateScreen() {
  const router = useRouter();
  const profile = useAppSelector((state) => state.profile.profile);
  // Arrived from the OTP screen's "Edit" link to fix a typo'd email. The draft
  // still exists (so the form prefills), so the resume guard has to stand down
  // or it would send them straight back to the screen they just left.
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const isEditing = edit === "1";
  // Load-bearing, not a nicety: step 2 is PUSHED on top of this screen, so
  // this one stays mounted while the user verifies. When verification writes
  // the profile, the resume effect below re-runs down here too and fires a
  // second navigation to step 3 — which is the duplicate screen in the stack.
  const isFocused = useIsFocused();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [usernameStatus, setUsernameStatus] = useState<UsernameStatus>("idle");
  const [hydrated, setHydrated] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { control, handleSubmit, setValue, watch, setError: setFieldError } =
    useForm<OpenStoreCreateForm>({
      resolver: yupResolver(openStoreCreateSchema as any),
      mode: "onBlur",
      defaultValues: {
        storeLogo: "",
        storeName: "",
        username: "",
        email: "",
        phoneNumber: "",
        password: "",
        confirmPassword: "",
        acceptedTerms: false,
      },
    });

  const storeLogo = watch("storeLogo");
  const storeName = watch("storeName");

  // Direct entry with a signup already underway — signing up again would just
  // fail on the duplicate email. Send them to the step they stopped at.
  useEffect(() => {
    if (isEditing || !isFocused) return;
    let cancelled = false;
    resolveOpenStoreResume(profile).then((resume) => {
      if (!cancelled && resume) router.replace(resume as never);
    });
    return () => {
      cancelled = true;
    };
  }, [profile, router, isEditing, isFocused]);

  // "Saved as you go" starts here, before any account exists — the draft is the
  // only place these answers live until step 2 verifies the code. The password
  // is never persisted; Supabase already holds it on the unconfirmed user.
  useEffect(() => {
    getStoreSignupDraft().then((draft) => {
      if (draft) {
        const restore: (keyof OpenStoreCreateForm)[] = [
          "storeLogo",
          "storeName",
          "username",
          "email",
          "phoneNumber",
        ];
        restore.forEach((key) => {
          const value = draft[key as keyof typeof draft];
          if (value) setValue(key, value as never, { shouldDirty: false });
        });
      }
      // Only now may the autosave run. Arming it before the prefill lands would
      // let an empty form write over the very draft it is about to restore.
      setHydrated(true);
    });
  }, [setValue]);

  // Autosave. Debounced because `watch` fires per keystroke and AsyncStorage
  // writes are not free; 600ms is long enough to batch a burst of typing and
  // short enough that closing the app mid-thought keeps it.
  useEffect(() => {
    if (!hydrated) return;
    const subscription = watch((values) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => {
        // The password is deliberately absent — see the note in the draft module.
        patchStoreSignupDraft({
          storeLogo: values.storeLogo ?? "",
          storeName: values.storeName ?? "",
          username: values.username ?? "",
          email: values.email ?? "",
          phoneNumber: values.phoneNumber ?? "",
        });
      }, AUTOSAVE_MS);
    });
    return () => {
      subscription.unsubscribe();
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [hydrated, watch]);

  const handleUsernameStatus = useCallback(
    (status: UsernameStatus) => setUsernameStatus(status),
    [],
  );

  const onSubmit = async (data: OpenStoreCreateForm) => {
    setLoading(true);
    setError(null);

    try {
      const email = data.email.trim().toLowerCase();
      const name = data.storeName.trim();
      const username = data.username.trim().toLowerCase();
      const phoneNumber = data.phoneNumber.trim();

      // The live check is a courtesy, not a guarantee — someone can claim the
      // name between the last keystroke and this submit. Re-check before the
      // account is created, since the username goes into the auth metadata the
      // DB trigger uses to build the profile row.
      if (await checkUsernameExists(username)) {
        setFieldError("username", {
          type: "manual",
          message: "That username is taken — try another",
        });
        setLoading(false);
        return;
      }

      // signUp() stays quiet about an address that already has an account when
      // email-enumeration protection is on, so ask before creating anything —
      // otherwise the next screen is an OTP that never arrives.
      if (await isEmailTaken(email)) {
        setFieldError("email", {
          type: "manual",
          message: "That email already has an account",
        });
        setError("This email is already registered. Please sign in instead.");
        setLoading(false);
        return;
      }

      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password: data.password,
        options: { data: { name, username } },
      });

      // An empty identities array means the address already has an account.
      if (authData?.user && authData.user.identities?.length === 0) {
        setError("This email is already registered. Please sign in instead.");
        setLoading(false);
        return;
      }

      if (authError) {
        setError(authError.message || "Failed to send your verification code.");
        setLoading(false);
        return;
      }

      // The code is now genuinely in their inbox, so the draft becomes
      // resumable at step 2. Until this flag lands, resume sends them back
      // here instead — to an OTP screen with no code would be a dead end.
      await patchStoreSignupDraft({
        storeLogo: data.storeLogo || "",
        storeName: name,
        username,
        email,
        phoneNumber,
        awaitingVerification: true,
      });

      track("store_open_step_create");
      router.push("/open-store/verify");
    } catch (err) {
      console.error("Error in open-store create step:", err);
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/open-store");
    }
  };

  /** The eye toggle, shared by both password fields. */
  const passwordToggle = (shown: boolean, onToggle: () => void) => (
    <Pressable onPress={onToggle} className="p-1">
      {shown ? (
        <EyeIcon width={20} height={20} color={INPUT_COLORS.border} />
      ) : (
        <EyeCloseIcon width={20} height={20} color={INPUT_COLORS.border} />
      )}
    </Pressable>
  );

  return (
    <OpenStoreStepLayout
      step={1}
      title="Create your store"
      subtitle="This is what buyers will see — your shop starts here."
      onBack={handleBack}
      onContinue={handleSubmit(onSubmit)}
      loading={loading}
      // A taken name is the one error worth blocking on: submitting would create
      // the auth user, then fail, leaving an unconfirmed account behind.
      ctaDisabled={usernameStatus === "taken"}
      error={error}
      footnote="Saved as you go — finish any time."
    >
      <ProfileImagePicker
        layout="row"
        value={storeLogo || null}
        onChange={(uri) => setValue("storeLogo", uri ?? "", { shouldDirty: true })}
        name={storeName || "Store"}
        title="Store logo"
        hint="Optional — add it now or later"
      />

      <RHFInput
        control={control}
        name="storeName"
        label="Store name"
        placeholder="Rima Thrift"
        autoCapitalize="words"
      />

      <StoreUsernameField
        control={control}
        name="username"
        onStatusChange={handleUsernameStatus}
      />

      <RHFInput
        control={control}
        name="email"
        label="Email"
        placeholder="you@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
      />

      <RHFInput
        control={control}
        name="phoneNumber"
        label="Phone number"
        placeholder="98XXXXXXXX"
        keyboardType="phone-pad"
        maxLength={10}
        autoComplete="tel"
        leftIcon={<PhoneCountryPrefix />}
      />

      <RHFInput
        control={control}
        name="password"
        label="Password"
        placeholder="At least 8 characters"
        secureTextEntry={!showPassword}
        autoCapitalize="none"
        rightIcon={passwordToggle(showPassword, () =>
          setShowPassword((v) => !v),
        )}
      />

      <RHFInput
        control={control}
        name="confirmPassword"
        label="Confirm password"
        placeholder="Repeat your password"
        secureTextEntry={!showConfirm}
        autoCapitalize="none"
        rightIcon={passwordToggle(showConfirm, () =>
          setShowConfirm((v) => !v),
        )}
      />

      <View className="mt-1">
        <RHFCheckbox
          control={control}
          name="acceptedTerms"
          disabled={loading}
          containerClassName="flex-row items-center gap-2"
          label={
            // Plain Typography, not <Link> — Link forces allowFontScaling
            // false and numberOfLines 1, so its label drifts out of size with
            // the surrounding copy at any device text scale.
            <View className="flex-row flex-wrap items-center gap-1">
              <Typography variation="body-sm" className="text-ink-soft">
                I agree to the
              </Typography>
              <Pressable onPress={() => router.push("/policies/terms")}>
                <Typography
                  variation="body-sm"
                  className="text-caramel font-sans-bold"
                >
                  Terms
                </Typography>
              </Pressable>
              <Typography variation="body-sm" className="text-ink-soft">
                and
              </Typography>
              <Pressable onPress={() => router.push("/policies/privacy")}>
                <Typography
                  variation="body-sm"
                  className="text-caramel font-sans-bold"
                >
                  Privacy Policy
                </Typography>
              </Pressable>
            </View>
          }
        />
      </View>
    </OpenStoreStepLayout>
  );
}
