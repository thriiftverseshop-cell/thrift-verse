import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { getSavedEmail, isRemembered } from "@/lib/auth/rememberMe";
import { checkEmailExists } from "@/lib/database-helpers";
import { saveSignupDraft } from "@/lib/auth/signupDraft";
import { LoginFormData, loginSchema } from "@/lib/validations/login";
import { setFormData } from "@/store";
import { useAppDispatch } from "@/store/hooks";
import { yupResolver } from "@hookform/resolvers/yup";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Pressable, View } from "react-native";
import { RHFCheckbox } from "../ReactHookForm/RHFCheckbox";
import { RHFInput } from "../ReactHookForm";

interface LoginFormProps {
  onLoginSuccess?: () => void | Promise<void>;
  isLoading?: boolean;
}

/**
 * The sign-in form — design system v2.1.
 *
 * Two pill fields, a "Remember me · Forgot password?" row, and one hero CTA.
 *
 * Remember me is not cosmetic: opting out discards the session at the next cold
 * start (lib/auth/rememberMe.ts) and drops the saved email, so a shared device
 * doesn't hand the next person a signed-in app.
 */
export function LoginForm({
  onLoginSuccess,
  isLoading = false,
}: LoginFormProps) {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { signIn } = useAuth();
  const [loading, setLoading] = useState(isLoading);
  const [formError, setFormError] = useState<string>("");

  const { control, handleSubmit, setValue } = useForm<LoginFormData>({
    resolver: yupResolver(loginSchema),
    mode: "onBlur",
    defaultValues: {
      email: "",
      password: "",
      rememberMe: true,
    },
  });

  // Prefill from the last successful sign-in on this device.
  useEffect(() => {
    const loadSavedData = async () => {
      const [savedEmail, remembered] = await Promise.all([
        getSavedEmail(),
        isRemembered(),
      ]);

      if (savedEmail) setValue("email", savedEmail);
      // Only an explicit opt-out turns it off — the box defaults to checked.
      if (!remembered) setValue("rememberMe", false);
    };

    loadSavedData();
  }, [setValue]);

  const onSubmit = async (data: LoginFormData): Promise<void> => {
    try {
      setLoading(true);
      setFormError("");

      const { error } = await signIn(
        data.email,
        data.password,
        data.rememberMe,
      );

      if (error) {
        const errorMsg = error.message?.toLowerCase() || "";

        if (
          errorMsg.includes("email not confirmed") ||
          errorMsg.includes("email_not_confirmed")
        ) {
          await saveSignupDraft({
            name: "",
            email: data.email.trim().toLowerCase(),
          });
          dispatch(setFormData({ email: "", password: "" }));
          setLoading(false);
          router.push("/(auth)/signup-step2");
          return;
        }

        // Supabase answers "invalid credentials" for a wrong password AND for
        // an address with no account, so ask which one it is. Only a clean
        // "no" says no account — if the check fails we say "invalid credentials".
        if (
          errorMsg.includes("invalid login credentials") ||
          errorMsg.includes("invalid_credentials") ||
          errorMsg.includes("user not found")
        ) {
          const { exists, error: checkError } = await checkEmailExists(data.email);
          const hasAccount = exists || !!checkError;
          setFormError(
            hasAccount
              ? "Invalid credentials. Check your password and try again."
              : "No account found with this email. Sign up to create one.",
          );
          setLoading(false);
          return;
        }

        // Generic error
        setFormError(error.message || "Invalid email or password");
        setLoading(false);
        return;
      }

      // Success - call the callback
      setLoading(false);
      await onLoginSuccess?.();
    } catch (error: any) {
      console.error("Login form error:", error);
      setFormError(
        error.message || "An unexpected error occurred. Please try again.",
      );
      setLoading(false);
    }
  };

  return (
    <View className="gap-4">
      <RHFInput
        control={control}
        name="email"
        label="Email"
        placeholder="name@example.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        editable={!loading}
      />

      <RHFInput
        control={control}
        name="password"
        label="Password"
        placeholder="Enter your password"
        secureTextEntry
        editable={!loading}
        autoCapitalize="none"
        autoComplete="current-password"
      />

      <View className="flex-row items-center justify-between gap-3">
        <RHFCheckbox
          control={control}
          name="rememberMe"
          label="Remember me"
          disabled={loading}
          containerClassName="flex-row items-center gap-2"
          labelClassName="text-ink-soft font-sans-regular"
        />

        <Pressable
          onPress={() => router.push("/(auth)/forgot-password")}
          accessibilityRole="link"
          testID="signin-forgot-password"
        >
          <Typography variation="h4" className="text-caramel font-sans-bold">
            Forgot password?
          </Typography>
        </Pressable>
      </View>

      {formError ? (
        <View className="rounded-2xl border border-status-error bg-status-error-bg p-3">
          <Typography variation="body-sm" className="text-status-error">
            {formError}
          </Typography>
        </View>
      ) : null}

      <Button
        label="Sign in"
        size="hero"
        isLoading={loading}
        onPress={handleSubmit(onSubmit)}
        fullWidth
        testID="signin-submit"
      />
    </View>
  );
}

export default LoginForm;
