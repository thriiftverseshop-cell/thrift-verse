import { ActionDock, CheckList, FormSection, NoticeCard } from "@/components/_atomic/molecules";
import { PasswordField } from "@/components/ui/PasswordField";
import { Typography } from "@/components/ui/Typography";
import { colors, spacing } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import {
  type ChangePasswordFormData,
  changePasswordSchema,
  isPasswordStrong,
  validatePasswordRequirements,
} from "@/lib/validations/change-password";
import { yupResolver } from "@hookform/resolvers/yup";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Keyboard, StyleSheet } from "react-native";
import { SettingsPage } from "../SettingsPage";

const PROVIDER_NAME: Record<string, string> = { google: "Google", apple: "Apple" };

/**
 * Change password. Accounts that sign in with Google or Apple have no
 * password here — they're told where it lives instead. The current password
 * is verified server-side before the new one is set.
 */
export function ChangePasswordScreen() {
  const router = useRouter();
  const toast = useToast();
  const { changePassword, hasPasswordAuth, getAuthProvider } = useAuth();
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const { control, handleSubmit, reset } = useForm<ChangePasswordFormData>({
    resolver: yupResolver(changePasswordSchema),
    // onTouched, so the button can enable before the first submit.
    mode: "onTouched",
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });
  const newPassword = useWatch({ control, name: "newPassword" }) ?? "";
  const confirmPassword = useWatch({ control, name: "confirmPassword" }) ?? "";
  const rules = validatePasswordRequirements(newPassword);

  if (!hasPasswordAuth()) {
    const provider = PROVIDER_NAME[getAuthProvider() ?? ""] ?? "your sign-in provider";
    return (
      <SettingsPage title="Change password" dock={<ActionDock label="Go back" onPress={() => router.back()} />}>
        <NoticeCard
          tone="info"
          title={`Your password lives with ${provider}`}
          lines={[
            `You sign in to Thriftverse with ${provider}, so there's no Thriftverse password to change.`,
            `To change it, update your ${provider} account password.`,
          ]}
        />
      </SettingsPage>
    );
  }

  const onSubmit = async (data: ChangePasswordFormData) => {
    if (!isPasswordStrong(data.newPassword)) {
      setApiError("Your new password doesn't meet all the requirements yet.");
      return;
    }
    Keyboard.dismiss();
    setLoading(true);
    setApiError(null);
    try {
      const result = await changePassword(data.currentPassword, data.newPassword);
      if (result.error) {
        setApiError(typeof result.error === "string" ? result.error : result.error.message || "Couldn't change your password");
        return;
      }
      toast.success("Password changed.");
      reset();
      router.back();
    } catch (error: any) {
      setApiError(error?.message ?? "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SettingsPage
      title="Change password"
      dock={<ActionDock label={loading ? "Updating…" : "Update password"} onPress={handleSubmit(onSubmit)} loading={loading} />}
    >
      {/* body-sm = 15/21 */}
      <Typography variation="body-sm" style={styles.intro}>
        Pick something you don&apos;t use anywhere else — it keeps your closet, orders and coins safe.
      </Typography>

      <FormSection label="Your password">
        <PasswordField control={control} name="currentPassword" label="Current password" placeholder="Enter current password" />
        <PasswordField control={control} name="newPassword" label="New password" placeholder="At least 8 characters" />
        <PasswordField control={control} name="confirmPassword" label="Confirm new password" placeholder="Repeat your new password" />
      </FormSection>

      <CheckList
        items={[
          { label: "At least 8 characters", met: rules.hasMinLength },
          { label: "Includes a number", met: rules.hasNumber },
          { label: "Includes a special character (@ $ ! % * ? &)", met: rules.hasSpecialChar },
          { label: "Both new passwords match", met: newPassword.length > 0 && newPassword === confirmPassword },
        ]}
      />

      {apiError ? <NoticeCard tone="error" title="Couldn't change your password" lines={[apiError]} /> : null}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  intro: { color: colors.inkSoft, paddingHorizontal: 6, paddingTop: spacing.xs },
});
