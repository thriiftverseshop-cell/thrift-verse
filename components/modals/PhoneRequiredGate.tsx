import { PhoneRequiredModal } from "@/components/modals/PhoneRequiredModal";
import { useSplashGone } from "@/lib/launch";
import { phonePromptReason } from "@/lib/onboarding";
import { useAppSelector } from "@/store/hooks";
import { usePathname } from "expo-router";
import React from "react";

/**
 * Decides whether the blocking phone modal should be shown for the current
 * session (see phonePromptReason in lib/onboarding.ts):
 *   - a seller who finished setup but has no phone (legacy accounts), or
 *   - anyone whose saved phone isn't a valid Nepali mobile (old numbers from
 *     before migration 087) — they're asked to update it.
 * Buyers / closet users without a phone and without seller setup are never
 * nagged. Never shown inside the /(auth) flow: the signup forms collect the
 * phone themselves, so don't double-prompt. Never under the launch splash
 * either: an RN Modal sits above it, so wait until the splash has faded out.
 */
export function PhoneRequiredGate() {
  const userId = useAppSelector((state) => state.auth.user?.id);
  const profile = useAppSelector((state) => state.profile.profile);
  const initialized = useAppSelector((state) => state.profile.initialized);
  const pathname = usePathname();
  const splashGone = useSplashGone();

  if (!splashGone) return null;
  if (!userId || !initialized || !profile) return null;
  const reason = phonePromptReason(profile);
  if (!reason) return null;
  // Avoid stacking on top of the signup flow
  if (pathname?.startsWith("/(auth)") || pathname?.includes("signup-step"))
    return null;

  return (
    <PhoneRequiredModal
      visible
      userId={userId}
      currentPhone={
        reason === "invalid" ? profile.phone_number ?? undefined : undefined
      }
    />
  );
}

export default PhoneRequiredGate;
