import MailIcon from "@/components/icons/MailIcon";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography/Typography";
import { colors } from "@/constants/tokens";
import { useRouter } from "expo-router";
import React from "react";
import { Image, Platform, Pressable, View } from "react-native";

/**
 * Flow 00 · the sign-in sheet.
 *
 * Slides up over the welcome screen when someone taps "Start thrifting". Every
 * way in lives here: email, the two OAuth providers, and the guest path — so
 * nobody is forced to make an account before they can look around.
 *
 * The app's BottomSheet with its own, larger title: this is a first
 * impression, not a menu. Presentational: the caller owns what each action does.
 */

const SHEET_TITLE = { fontSize: 30, lineHeight: 36 } as const;

interface AuthSheetProps {
  visible: boolean;
  onClose: () => void;
  onEmail: () => void;
  onGoogle: () => void;
  onApple?: () => void;
  onGuest: () => void;
  /** Copy above the buttons — differs when the sheet is raised by a gated action. */
  title?: string;
  subtitle?: string;
  /** The quiet link under the divider. Mid-flow the user is already a guest, so it reads "Keep browsing". */
  guestLabel?: string;
  /** An OAuth sign-in is running — the buttons wait. */
  busy?: boolean;
  /** Why the last sign-in failed; shown above the buttons. */
  error?: string;
}

export function AuthSheet({
  visible,
  onClose,
  onEmail,
  onGoogle,
  onApple,
  onGuest,
  title = "Good to see you",
  subtitle = "Sign in to save finds, follow closets, and check out faster.",
  guestLabel = "Just browsing — Continue As Guest",
  busy = false,
  error,
}: AuthSheetProps) {
  const router = useRouter();

  // Apple requires its button on iOS and forbids it elsewhere.
  const showApple = Platform.OS === "ios" && !!onApple;

  return (
    <BottomSheet visible={visible} onClose={onClose} padded={false}>
      {/* Wider than the sheet's own gutter: the welcome screen's hero margin. */}
      <View className="px-hero pt-2 pb-3">
        <Typography
          variation="display"
          className="text-ink"
          style={SHEET_TITLE}
        >
          {title}
        </Typography>
        <Typography
          variation="h2"
          className="text-ink-soft font-sans-regular mt-2"
        >
          {subtitle}
        </Typography>

        {error ? (
          <Typography variation="label" className="text-status-error mt-4" accessibilityRole="alert">
            {error}
          </Typography>
        ) : null}

        <View className="gap-4 mt-6">
          <Button
            label="Continue with Email"
            size="hero"
            icon={<MailIcon width={20} height={20} color={colors.white} />}
            onPress={onEmail}
            testID="auth-sheet-email"
          />

          <Button
            label="Continue with Google"
            variant="secondary"
            className="flex-row items-center justify-center rounded-full h-control-hero bg-white border-[1.5px] border-line-strong active:opacity-80"
            textClassName="text-ink"
            icon={
              <Image
                source={require("@/assets/auth/signin/google.png")}
                style={{ width: 20, height: 20 }}
                resizeMode="contain"
              />
            }
            onPress={onGoogle}
            disabled={busy}
            testID="auth-sheet-google"
          />

          {showApple && (
            <Button
              label="Continue with Apple"
              variant="secondary"
              className="flex-row items-center justify-center rounded-full h-control-hero bg-white border-[1.5px] border-line-strong active:opacity-80"
              textClassName="text-ink"
              icon={
                <Image
                  source={require("@/assets/auth/signin/apple.png")}
                  style={{ width: 20, height: 20 }}
                  resizeMode="contain"
                />
              }
              onPress={onApple}
              disabled={busy}
              testID="auth-sheet-apple"
            />
          )}
        </View>

        {/* ── OR divider ─────────────────────────────────────── */}
        <View className="flex-row items-center gap-3 my-8">
          <View className="flex-1 h-px bg-line" />
          <Typography variation="overline" className="text-ink-faint">
            or
          </Typography>
          <View className="flex-1 h-px bg-line" />
        </View>

        {/* Guests can browse — the spec is explicit that buying is not gated */}
        <Pressable
          onPress={onGuest}
          accessibilityRole="button"
          testID="auth-sheet-guest"
          className="items-center"
        >
          <Typography variation="h2" className="text-caramel font-sans-bold">
            {guestLabel}
          </Typography>
        </Pressable>

        {/* ── Fine print ─────────────────────────────────────── */}
        <View className="flex-row flex-wrap justify-center mt-5">
          <Typography variation="body" className="text-ink-faint">
            By continuing you agree to our{" "}
          </Typography>
          <Pressable onPress={() => router.push("/policies/terms")}>
            <Typography variation="body" className="text-ink-soft underline">
              Terms
            </Typography>
          </Pressable>
          <Typography variation="body" className="text-ink-faint">
            {" "}
            and{" "}
          </Typography>
          <Pressable onPress={() => router.push("/policies/privacy")}>
            <Typography variation="body" className="text-ink-soft underline">
              Privacy Policy
            </Typography>
          </Pressable>
          <Typography variation="body" className="text-ink-faint">
            .
          </Typography>
        </View>
      </View>
    </BottomSheet>
  );
}
