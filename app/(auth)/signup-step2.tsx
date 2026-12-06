import { OTPInput } from "@/components/atoms/OTPInput";
import { ResendCodeSection } from "@/components/atoms/ResendCodeSection";
import { BrandHeaderLayout } from "@/components/layouts";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { useToast } from "@/contexts/ToastContext";
import { useOnboardingBack } from "@/hooks/useOnboardingBack";
import { useOtpVerification } from "@/hooks/useOtpVerification";
import { Events, track } from "@/lib/analytics/events";
import { clearSignupDraft, getSignupDraft } from "@/lib/auth/signupDraft";
import { checkUsernameExists } from "@/lib/database-helpers";
import { maskEmail } from "@/lib/mask-email";
import { previousOnboardingRoute } from "@/lib/onboarding";
import { uploadProfileImage } from "@/lib/storage-helpers";
import { supabase } from "@/lib/supabase";
import { fetchUserProfile, setFormData } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { colors } from "@/constants/tokens";

/** One-off headline scale, matching the rest of the auth flow. */
const TITLE = { fontSize: 32, lineHeight: 38 } as const;

// Build a unique placeholder store_username from the user's name. Must satisfy
// the DB constraint store_username ~ '^[a-z0-9]{1,63}$' (lowercase alphanumerics
// only, NO hyphens/underscores) and avoid reserved subdomains. A trailing numeric
// suffix keeps it unique AND ensures it's never a bare reserved word (those are
// plain words). Users pick a real, prettier username later in seller setup.
async function buildUniqueStoreUsername(name: string): Promise<string> {
  const base =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 40) || "user";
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

  const toast = useToast();
  // Verify-then-create: no account/session exists until the code is verified. The
  // email/name come from Redux during a normal flow, but Redux is in-memory only —
  // after an app kill we rehydrate them from the persisted AsyncStorage draft so the
  // user can resume verifying instead of being stranded. The password is never
  // needed here (verifyOtp only needs email + token).
  const [email, setEmail] = useState(signupState.formData.email || "");
  const [name, setName] = useState(signupState.formData.name || "");
  const [phone, setPhone] = useState(signupState.formData.phoneNumber || "");

  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [hydrating, setHydrating] = useState(!signupState.formData.email);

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

  const autoResentRef = useRef(false);
  // Guards against a double-submit racing the async `loading` state: a fast
  // double-tap can re-enter handleVerifyOtp before the button visually disables,
  // which would push signup-step3 onto the stack twice.
  const verifyingRef = useRef(false);

  /**
   * Supabase's way of saying "this address finished signing up long ago".
   * Matched loosely because the wording has changed across GoTrue versions and
   * the consequence of missing it is a screen the user cannot escape.
   */
  const isAlreadyConfirmed = (message: string) =>
    message.includes("already confirmed") ||
    message.includes("already registered") ||
    message.includes("already been registered");

  /** Abandon a verification that can never complete and offer the real door. */
  const leaveForSignIn = async () => {
    track(Events.SIGNUP_EMAIL_TAKEN);
    await clearSignupDraft();
    dispatch(setFormData({ email: "", password: "" }));
    toast.info("This email is already registered. Please sign in.");
    router.replace("/(auth)/signin");
  };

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
        // The address is already a finished account — there is no signup left
        // to verify, so no code can ever arrive here. Send them to sign in.
        if (isAlreadyConfirmed(msg)) {
          await leaveForSignIn();
          return;
        }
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
      restartTimer();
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
    track(Events.SIGNUP_EMAIL_CHANGED);
    await clearSignupDraft();
    dispatch(setFormData({ email: "", password: "" }));
    router.replace("/(auth)/signup-step1");
  };

  const handleVerifyOtp = async () => {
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
        track(Events.SIGNUP_CODE_FAILED);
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
        data.user.user_metadata?.name ||
        name ||
        signupState.formData.name ||
        "";
      // Step 1 now collects the username, and it was checked for collisions
      // there — only fall back to a generated one for accounts that started
      // before that field existed (a resumed draft, an OAuth profile).
      const chosenUsername = signupState.formData.username?.trim();
      const storeUsername = chosenUsername
        ? chosenUsername.toLowerCase()
        : await buildUniqueStoreUsername(resolvedName);

      // The picker hands back a local file:// URI, which is meaningless to any
      // other device. Upload it and store the public URL instead. A failed
      // upload must not block the account — the user can set a photo later.
      const localPhoto = signupState.formData.profileImage;
      let profileImageUrl: string | null = null;
      if (localPhoto && !/^https?:\/\//.test(localPhoto)) {
        const upload = await uploadProfileImage(data.user.id, localPhoto);
        profileImageUrl = upload.success ? (upload.url ?? null) : null;
        if (!upload.success) {
          console.error("Profile image upload failed:", upload.error);
          track(Events.UPLOAD_FAILED);
        }
      } else {
        profileImageUrl = localPhoto || null;
      }

      // A verified account IS a finished closet account — buying, saving and
      // following need nothing more. `auth_completed` is the gate the resolver
      // reads, and signup_step parks at 6, its "done" cursor. Selling is opted
      // into later via signup-step4?mode=seller-setup, which is what
      // `seller_onboarding_completed: false` leaves open.
      // UPSERT, not insert: the DB trigger handle_new_user_profile() already
      // created this row at signUp time (it fires once the auth metadata carries
      // both name and username), with signup_step defaulting to 1 and
      // auth_completed false. A plain insert loses to that row on 23505 and the
      // completion flags below never land — which strands the account in the
      // signup wizard on every relaunch.
      const { error: profileError } = await supabase.from("profiles").upsert(
        {
          id: data.user.id,
          name: resolvedName,
          store_username: storeUsername,
          // Every signup is a closet account. `seller_type` is not cosmetic — it
          // gates the seller section in settings and store verification, and a
          // null reads there as "no type set" rather than as a closet user.
          // Upgrading to "store" happens in seller setup.
          seller_type: "closet",
          signup_step: 6,
          auth_completed: true,
          seller_onboarding_completed: false,
          bio: "",
          profile_image: profileImageUrl,
          currency: "NPR",
          address: "",
          // WhatsApp number from step 1 — saved for every account (buyers too),
          // so it survives even if the user never runs seller setup.
          phone_number: phone || signupState.formData.phoneNumber || null,
        },
        { onConflict: "id" },
      );

      // 23505 should no longer be reachable via upsert, but stay tolerant of it
      // in case a concurrent write beats us to the row.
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

      track(Events.SIGNUP_EMAIL_VERIFIED);
      // Replace (not push): the email is now confirmed, so the OTP screen must not
      // remain in the back stack. Replacing also means a re-entrant call can't
      // stack a second copy of the success screen.
      router.replace("/(auth)/signup-success");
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
        if (isAlreadyConfirmed(error.message?.toLowerCase() || "")) {
          await leaveForSignIn();
          setResendLoading(false);
          return;
        }
        setErrorMessage(
          error.message || "Failed to resend code. Please try again.",
        );
        setResendLoading(false);
        return;
      }

      // Only the tap counts: the silent resend on resume is not a user choice.
      track(Events.SIGNUP_CODE_RESENT);
      toast.success("A new verification code has been sent to your email.");

      restartTimer();
      resetOtp();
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
      <BrandHeaderLayout logoSize="sm" showBackButton={false}>
        <View className="flex-1 items-center justify-center">
          {hydrating && <ActivityIndicator size="large" color={colors.ink} />}
        </View>
      </BrandHeaderLayout>
    );
  }

  return (
    <BrandHeaderLayout logoSize="sm" onBack={handleBack}>
      <View className="px-hero pt-6 flex-1">
        {/* ── Headline ───────────────────────────────────────── */}
        <Typography variation="display" className="text-ink" style={TITLE}>
          Verify your email
        </Typography>

        {/* The address, masked, with the typo escape hatch beside it. */}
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
            onPress={handleChangeEmail}
            disabled={loading}
            accessibilityRole="link"
            testID="signup-edit-email"
          >
            <Typography
              variation="body"
              className="text-caramel font-sans-bold"
            >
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
              testID={`signup-otp-${index}`}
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
            onResendPress={handleResendCode}
          />
        </View>

        <View className="mt-6">
          <Button
            label="Verify"
            size="hero"
            onPress={handleVerifyOtp}
            isLoading={loading}
            disabled={loading}
            fullWidth
            testID="signup-verify"
          />
        </View>

        {/* ── Footer ─────────────────────────────────────────── */}
        <Pressable
          className="mt-auto pt-10 flex-row items-center justify-center gap-1"
          onPress={handleChangeEmail}
          disabled={loading}
          accessibilityRole="link"
          testID="signup-start-over"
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
