import { AuthSheet } from "@/components/auth";
import { useAppleSignIn } from "@/hooks/useAppleSignIn";
import { useGoogleSignIn } from "@/hooks/useGoogleSignIn";
import { setReturnTo } from "@/lib/auth-return";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useEffect } from "react";
import type { GuestAuthSheetProps } from "./GuestAuthSheet.types";

WebBrowser.maybeCompleteAuthSession();

/**
 * The Flow 00 sign-in sheet, raised mid-flow by a guest's gated tap. Google and
 * Apple finish right here and the app resumes at `returnTo`; email hands off
 * to the sign-in screen. "Keep browsing" just closes — they're already a guest.
 */
export function GuestAuthSheet({ visible, title, subtitle, returnTo, onClose }: GuestAuthSheetProps) {
  const router = useRouter();
  const google = useGoogleSignIn();
  const apple = useAppleSignIn();

  // Same as the sign-in screen: warm Custom Tabs on Android so the first OAuth tap doesn't fail.
  useEffect(() => {
    if (!visible) return;
    WebBrowser.warmUpAsync().catch(() => {});
    return () => {
      WebBrowser.coolDownAsync().catch(() => {});
    };
  }, [visible]);

  const remember = () => {
    // Fire-and-forget; nothing should wait on storage.
    if (returnTo) setReturnTo(returnTo);
  };

  const close = () => {
    google.clearError();
    apple.clearError();
    onClose();
  };

  return (
    <AuthSheet
      visible={visible}
      title={title}
      subtitle={subtitle}
      guestLabel="Not now — keep browsing"
      busy={google.isLoading || apple.isLoading}
      error={google.error || apple.error}
      onClose={close}
      onGuest={close}
      onEmail={() => {
        remember();
        close();
        router.push("/(auth)/signin?reason=guest");
      }}
      onGoogle={() => {
        remember();
        google.handleGoogleSignIn();
      }}
      onApple={() => {
        remember();
        apple.handleAppleSignIn();
      }}
    />
  );
}
