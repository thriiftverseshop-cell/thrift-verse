import { OTPInput } from "@/components/atoms/OTPInput";
import { ResendCodeSection } from "@/components/atoms/ResendCodeSection";
import { BrandHeaderLayout } from "@/components/layouts";
import { OpenStoreStepCounter } from "@/components/open-store";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { OPEN_STORE_TOTAL_STEPS } from "@/constants/open-store";
import { colors, fonts } from "@/constants/tokens";
import { useToast } from "@/contexts/ToastContext";
import {
  clearStoreSignupDraft,
  getStoreSignupDraft,
  type StoreSignupDraft,
} from "@/lib/open-store-draft";
import { Events, track } from "@/lib/analytics/events";
import { uploadProfileImage } from "@/lib/storage-helpers";
import { supabase } from "@/lib/supabase";
import { fetchUserProfile } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  type TextInputInstance,
  View,
} from "react-native";

const TITLE = {
  fontSize: 30,
  lineHeight: 36,
  fontFamily: fonts.extrabold,
} as const;

const RESEND_SECONDS = 60;

/**
 * Open Store — step 2/5: verify the email, and create the account.
 *
 * This screen is the commit point of step 1. Supabase confirms the address and
 * hands back a session, and only then does the profile row get written — as a
 * `seller_type: "store"` account, which is what separates this flow from the
 * closet wizard from here on.
 *
 * `seller_onboarding_completed` stays false: the store cannot list anything
 * until payout details land in step 4.
 */
export default function OpenStoreVerifyScreen() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const toast = useToast();

  const [draft, setDraft] = useState<StoreSignupDraft | null>(null);
  const [hydrating, setHydrating] = useState(true);
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [timer, setTimer] = useState(RESEND_SECONDS);
  const [canResend, setCanResend] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputRefs = useRef<(TextInputInstance | null)[]>([]);
  // Guards a double-tap racing the async `loading` state: a fast second tap can
  // re-enter before the button visually disables, pushing step 3 on twice.
  const verifyingRef = useRef(false);

  // Nothing to verify unless step 1 actually ran signUp — `awaitingVerification`
  // is what says a code was emailed. A half-typed draft (or a direct deep link)
  // belongs back on step 1, not on an OTP screen waiting for a code that was
  // never sent.
  useEffect(() => {
    getStoreSignupDraft().then((stored) => {
      if (!stored?.email || !stored.awaitingVerification) {
        router.replace("/open-store/create");
        return;
      }
      setDraft(stored);
      setHydrating(false);
    });
  }, [router]);

  useEffect(() => {
    if (timer <= 0) {
      setCanResend(true);
      return;
    }
    const id = setTimeout(() => setTimer((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [timer]);

  const handleOtpChange = (value: string, index: number) => {
    if (value && !/^\d+$/.test(value)) return;
    const next = [...otp];
    next[index] = value;
    setOtp(next);
    setError(null);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === "Backspace" && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // Typo escape hatch: the address belongs to someone else and the code will
  // never arrive. The abandoned unconfirmed account self-expires (migration
  // 026), freeing the address for its real owner.
  //
  // `?edit=1` matters — the draft is deliberately left in place so the store
  // name, logo and username come back prefilled, and without the flag step 1's
  // resume guard would read that same draft and bounce straight back here.
  const handleEditEmail = () => router.replace("/open-store/create?edit=1");

  const handleVerify = async () => {
    const code = otp.join("");
    if (code.length !== 6) {
      setError("Please enter the complete 6-digit code");
      return;
    }
    if (!draft) return;
    if (verifyingRef.current) return;
    verifyingRef.current = true;

    setLoading(true);
    setError(null);

    try {
      const { data, error: otpError } = await supabase.auth.verifyOtp({
        email: draft.email,
        token: code,
        type: "signup",
      });

      if (otpError || !data.user) {
        const message = otpError?.message?.toLowerCase() ?? "";
        setError(
          message.includes("expired") || message.includes("invalid")
            ? "That code has expired or is invalid. Tap Resend for a new one."
            : otpError?.message || "Verification failed. Please try again.",
        );
        setLoading(false);
        verifyingRef.current = false;
        return;
      }

      // The picker hands back a local file:// URI, meaningless to any other
      // device. A failed upload must not block the account — the logo can be
      // set later from store settings.
      let logoUrl: string | null = null;
      if (draft.storeLogo && !/^https?:\/\//.test(draft.storeLogo)) {
        const upload = await uploadProfileImage(data.user.id, draft.storeLogo);
        logoUrl = upload.success ? (upload.url ?? null) : null;
        if (!upload.success) {
          console.error("Store logo upload failed:", upload.error);
          track(Events.UPLOAD_FAILED);
        }
      } else {
        logoUrl = draft.storeLogo || null;
      }

      // UPSERT, not insert: the DB trigger handle_new_user_profile() already
      // created this row at signUp time (it fires once the auth metadata carries
      // both name and username). A plain insert loses to it on 23505 and the
      // flags below never land, stranding the account on every relaunch.
      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: data.user.id,
          // A store's name is the store's name — step 1 collects no separate
          // personal name, so this is what buyers see everywhere.
          name: draft.storeName,
          store_username: draft.username,
          seller_type: "store",
          // They chose "Open a store" themselves — never ask "Do you run a
          // store?" (app/open-store/confirm.tsx). Needs migration 050.
          store_confirmed_at: new Date().toISOString(),
          signup_step: 6,
          auth_completed: true,
          // Steps 3 and 4 still to go; a store cannot list until payout lands.
          seller_onboarding_completed: false,
          bio: "",
          profile_image: logoUrl,
          currency: "NPR",
          address: "",
          phone_number: draft.phoneNumber || null,
          seller_data: { store_name: draft.storeName },
        },
        { onConflict: "id" },
      );

      if (profileError && profileError.code !== "23505") {
        console.error("Store profile creation error:", profileError);
        setError("We couldn't finish creating your store. Please try again.");
        setLoading(false);
        verifyingRef.current = false;
        return;
      }

      // The profile row now holds everything the draft was standing in for.
      await clearStoreSignupDraft();
      await dispatch(fetchUserProfile(data.user.id));

      track("store_open_step_verify");
      // Replace, not push: the email is confirmed, so the OTP screen must not
      // stay in the back stack.
      router.replace("/open-store/presence");
    } catch (err) {
      console.error("Unexpected store verification error:", err);
      setError("Something went wrong. Please try again.");
      setLoading(false);
      verifyingRef.current = false;
    }
  };

  const handleResend = async () => {
    if (!draft) return;
    setResendLoading(true);
    setError(null);
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: draft.email,
      });
      if (resendError) {
        setError(resendError.message || "Failed to resend the code.");
        return;
      }
      toast.success("A new code is on its way to your email.");
      setTimer(RESEND_SECONDS);
      setCanResend(false);
      setOtp(["", "", "", "", "", ""]);
      inputRefs.current[0]?.focus();
    } catch {
      setError("Failed to resend the code. Please try again.");
    } finally {
      setResendLoading(false);
    }
  };

  if (hydrating || !draft) {
    return (
      <BrandHeaderLayout logoSize="sm" showBackButton={false}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color={colors.ink} />
        </View>
      </BrandHeaderLayout>
    );
  }

  return (
    <BrandHeaderLayout
      logoSize="sm"
      onBack={handleEditEmail}
      headerRight={
        <OpenStoreStepCounter step={2} total={OPEN_STORE_TOTAL_STEPS} />
      }
      contentStyle={{ paddingHorizontal: 0 }}
    >
      <View className="flex-1 px-hero pt-6">
        <Typography variation="display" className="text-ink" style={TITLE}>
          Verify your email
        </Typography>

        {/* The address, with the typo escape hatch beside it. Shown in full,
            not masked — the user typed it one screen ago and needs to be able
            to spot the typo they are here to fix. */}
        <View className="flex-row flex-wrap items-center mt-2">
          <Typography variation="body" className="text-ink-soft">
            We sent a 6-digit code to{" "}
          </Typography>
          <Typography variation="body" className="text-ink font-sans-bold">
            {draft.email}
          </Typography>
          <Typography variation="body" className="text-ink-soft">
            {" · "}
          </Typography>
          <Pressable
            onPress={handleEditEmail}
            disabled={loading}
            accessibilityRole="link"
            testID="open-store-edit-email"
          >
            <Typography variation="body" className="text-caramel font-sans-bold">
              Edit
            </Typography>
          </Pressable>
        </View>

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
              hasError={!!error}
              isFilled={!!digit}
              editable={!loading}
              keyboardType="number-pad"
              maxLength={1}
            />
          ))}
        </View>

        {error ? (
          <Typography
            variation="body-sm"
            className="text-status-error-text mt-4"
          >
            {error}
          </Typography>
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
            testID="open-store-verify"
          />
        </View>

        <View className="flex-1" />

        <Typography
          variation="body-sm"
          className="text-ink-faint text-center font-sans-regular mb-2"
        >
          Verifying creates your account — your store comes next.
        </Typography>
      </View>
    </BrandHeaderLayout>
  );
}
