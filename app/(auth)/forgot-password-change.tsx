import { RHFInput } from "@/components/forms/ReactHookForm";
import CheckIcon from "@/components/icons/CheckIcon";
import EyeCloseIcon from "@/components/icons/EyeCloseIcon";
import EyeIcon from "@/components/icons/EyeIcon";
import { BrandHeaderLayout } from "@/components/layouts";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { INPUT_COLORS } from "@/constants/theme";
import { colors } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { yupResolver } from "@hookform/resolvers/yup";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CommonActions, useNavigation } from "expo-router/react-navigation";
import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import * as yup from "yup";

/** One-off headline scale, matching the rest of the auth flow. */
const TITLE = { fontSize: 32, lineHeight: 38 } as const;

// Deliberately the same single rule as signup (lib/validations/signup-step1.ts).
// A reset that demands more than signup does locks people out of their own
// account for a rule they were never asked to meet when they created it.
const passwordSchema = yup.object({
  newPassword: yup
    .string()
    .min(8, "Password must be at least 8 characters")
    .required("Password is required"),
  confirmPassword: yup
    .string()
    .oneOf([yup.ref("newPassword")], "Passwords must match")
    .required("Please confirm your password"),
});

export type PasswordChangeFormData = yup.InferType<typeof passwordSchema>;

export default function ForgotPasswordChangeScreen() {
  const navigation = useNavigation();
  const toast = useToast();
  const { updatePassword, signOut } = useAuth();

  const [loading, setLoading] = useState(false);

  /**
   * Leave the reset flow for good.
   *
   * A `replace` only swaps THIS screen — forgot-password and the verification
   * screen stay on the stack underneath, so back walks into a spent OTP and a
   * form for an account that has already been reset. Resetting the auth stack
   * leaves sign-in as the only route, so there is nothing to go back to.
   */
  const exitToSignIn = () => {
    navigation.dispatch(
      CommonActions.reset({ index: 0, routes: [{ name: "signin" }] }),
    );
  };
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const { control, handleSubmit, watch } = useForm<PasswordChangeFormData>({
    resolver: yupResolver(passwordSchema),
    mode: "onChange",
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  const newPassword = watch("newPassword");

  const handleUpdatePassword = async (data: PasswordChangeFormData) => {
    setLoading(true);

    try {
      const { error } = await updatePassword(data.newPassword);

      if (error) {
        toast.error(error.message || "Failed to update password");
        setLoading(false);
        return;
      }

      // Clear the recovery flag FIRST — the boot resolver reads it, and would
      // send the user straight back to this screen otherwise.
      await AsyncStorage.removeItem("@thriftverse:recovery_pending");
      toast.success("Password updated");

      // End the recovery session and send them to sign in with the new
      // password. Keeping the session would leave them signed in on a
      // short-lived recovery token, and the boot resolver would then route on
      // their onboarding state — which drops a half-onboarded account into the
      // signup wizard right after a password reset.
      await signOut();
      exitToSignIn();
    } catch (error) {
      console.error("Error:", error);
      toast.error("An error occurred. Please try again.");
      setLoading(false);
    }
  };

  /** The eye toggle, shared by both fields. */
  const eye = (shown: boolean, onToggle: () => void) => (
    <Pressable onPress={onToggle} className="p-1">
      {shown ? (
        <EyeIcon width={20} height={20} color={INPUT_COLORS.border} />
      ) : (
        <EyeCloseIcon width={20} height={20} color={INPUT_COLORS.border} />
      )}
    </Pressable>
  );

  return (
    // Back leaves the reset flow entirely — every screen behind this one is
    // spent (the code is used, the account is mid-recovery), so returning to
    // any of them is a dead end.
    <BrandHeaderLayout logoSize="sm" onBack={exitToSignIn}>
      <View className="px-hero pt-6 flex-1">
        {/* ── Headline ───────────────────────────────────────── */}
        <Typography variation="display" className="text-ink" style={TITLE}>
          Create a new password
        </Typography>
        <Typography variation="body" className="text-ink-soft mt-2">
          Make it different from ones you&apos;ve used before.
        </Typography>

        {/* ── Fields ─────────────────────────────────────────── */}
        <View className="mt-7 gap-4">
          <View>
            <RHFInput
              control={control}
              name="newPassword"
              label="New password"
              placeholder="Enter your new password"
              secureTextEntry={!showPassword}
              rightIcon={eye(showPassword, () => setShowPassword(!showPassword))}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />

            <View className="mt-2">
              <Rule met={newPassword.length >= 8} text="At least 8 characters" />
            </View>
          </View>

          <RHFInput
            control={control}
            name="confirmPassword"
            label="Confirm password"
            placeholder="Repeat your new password"
            secureTextEntry={!showConfirm}
            rightIcon={eye(showConfirm, () => setShowConfirm(!showConfirm))}
            autoCapitalize="none"
            autoCorrect={false}
            editable={!loading}
          />

          <Button
            label="Update password"
            size="hero"
            onPress={handleSubmit(handleUpdatePassword)}
            isLoading={loading}
            // Never gated on validity — a dead button explains nothing. Tapping
            // it runs the resolver, so an empty or mismatched field says so
            // underneath itself.
            disabled={loading}
            fullWidth
            testID="password-change-submit"
          />
        </View>

        {/* ── Footer ─────────────────────────────────────────── */}
        <Typography
          variation="body-sm"
          className="text-ink-faint text-center mt-auto pt-10"
        >
          You&apos;ll sign in with your new password.
        </Typography>
      </View>
    </BrandHeaderLayout>
  );
}

/** One live password rule — a check once met, a quiet hairline dot until then. */
function Rule({ met, text }: { met: boolean; text: string }) {
  return (
    <View className="flex-row items-center gap-2">
      {met ? (
        <CheckIcon width={14} height={14} color={colors.success} />
      ) : (
        <View className="w-3.5 h-3.5 items-center justify-center">
          <View className="w-1.5 h-1.5 rounded-full bg-line-strong" />
        </View>
      )}
      <Typography
        variation="body-sm"
        className={met ? "text-ink" : "text-ink-faint"}
      >
        {text}
      </Typography>
    </View>
  );
}
