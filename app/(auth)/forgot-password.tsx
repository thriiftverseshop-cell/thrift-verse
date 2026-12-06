import { BrandHeaderLayout } from "@/components/layouts";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input/Input";
import { Typography } from "@/components/ui/Typography/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { Events, track } from "@/lib/analytics/events";
import { checkEmailExists, getUserAuthMethod } from "@/lib/database-helpers";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";

/** One-off headline scale, matching sign-in. The `display` token stays 36/42. */
const TITLE = { fontSize: 32, lineHeight: 38 } as const;

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const toast = useToast();
  const { resetPasswordForEmail, signInWithGoogle } = useAuth();
  const [email, setEmail] = useState("");
  const [emailError, setEmailError] = useState("");
  const [loading, setLoading] = useState(false);
  const [isGoogleUser, setIsGoogleUser] = useState(false);

  useEffect(() => {
    track(Events.FORGOT_PASSWORD_STARTED);
  }, []);

  const validateEmail = (text: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(text);
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    if (emailError) {
      setEmailError("");
    }
  };

  const handleEmailBlur = () => {
    if (email.trim() && !validateEmail(email)) {
      setEmailError("Please enter a valid email address");
    }
  };

  const onSubmit = async () => {
    if (!email.trim()) {
      setEmailError("Email is required");
      return;
    }

    if (!validateEmail(email)) {
      setEmailError("Please enter a valid email address");
      return;
    }

    setLoading(true);

    try {
      const emailCheck = await checkEmailExists(email);

      if (!emailCheck.exists) {
        setEmailError("No account found with this email");
        setLoading(false);
        return;
      }

      const authMethod = await getUserAuthMethod(email);

      if (authMethod === "google") {
        setIsGoogleUser(true);
        setLoading(false);
        return;
      }

      const { error } = await resetPasswordForEmail(email);

      if (error) {
        toast.error(error.message || "Failed to send code");
        setLoading(false);
        return;
      }

      toast.success("Code sent to your email!");
      router.push({
        pathname: "/(auth)/forgot-password-verification",
        params: { email },
      });
    } catch (error) {
      console.error("Error:", error);
      toast.error("An error occurred. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    try {
      const { error } = await signInWithGoogle();
      if (error) {
        if (error.message !== "Sign in was cancelled") track(Events.LOGIN_FAILED);
        toast.error(error.message || "Google sign in failed");
      } else {
        router.replace("/(tabs)/home");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <BrandHeaderLayout logoSize="sm">
      <View className="px-hero pt-6 flex-1">
        {/* ── Headline ───────────────────────────────────────── */}
        <Typography variation="display" className="text-ink" style={TITLE}>
          Reset your password
        </Typography>
        <Typography variation="body" className="text-ink-soft mt-2">
          Enter the email on your account and we&apos;ll mail you a code.
        </Typography>

        {/* ── Email + CTA ────────────────────────────────────── */}
        <View className="mt-7 gap-6">
          <Input
            label="Email"
            value={email}
            onChangeText={handleEmailChange}
            onBlur={handleEmailBlur}
            placeholder="name@example.com"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            editable={!loading}
            errorMessage={emailError}
            variant={emailError ? "error" : "default"}
            testID="forgot-password-email"
          />

          <Button
            label="Send code"
            size="hero"
            onPress={onSubmit}
            isLoading={loading}
            disabled={loading}
            fullWidth
            testID="forgot-password-submit"
          />
        </View>

        {/* ── Footer ─────────────────────────────────────────── */}
        <Pressable
          className="mt-auto pt-10 flex-row items-center justify-center gap-1"
          onPress={() => router.back()}
          accessibilityRole="link"
          testID="forgot-password-back-to-signin"
        >
          <Typography variation="body" className="text-ink-soft">
            Remembered it?
          </Typography>
          <Typography variation="body" className="text-caramel font-sans-bold">
            Back to sign in
          </Typography>
        </Pressable>
      </View>

      {/* ── Google-account interstitial ─────────────────────────
          This email has no password to reset — it signs in through Google —
          so send them to the provider instead of mailing a dead code. */}
      <Modal
        visible={isGoogleUser}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setIsGoogleUser(false)}
      >
        <View className="flex-1 bg-ink/45 justify-center items-center px-hero">
          <View className="bg-white rounded-card w-full p-6 gap-6">
            <View className="gap-2">
              <Typography variation="h1" className="text-ink text-center">
                Google account detected
              </Typography>
              <Typography
                variation="body"
                className="text-ink-soft text-center"
              >
                This email signs in with Google, so there&apos;s no password to
                reset. Continue with Google instead.
              </Typography>
            </View>

            <View className="gap-3">
              <Button
                label="Continue with Google"
                size="hero"
                onPress={handleGoogleSignIn}
                isLoading={loading}
                disabled={loading}
                fullWidth
                testID="forgot-password-google"
              />
              <Pressable
                onPress={() => {
                  setIsGoogleUser(false);
                  setEmail("");
                  setEmailError("");
                }}
                className="py-2 items-center"
                accessibilityRole="button"
              >
                <Typography variation="body" className="text-ink-soft">
                  Try a different email
                </Typography>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </BrandHeaderLayout>
  );
}
