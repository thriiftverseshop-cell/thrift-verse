import { PhoneRequiredModal } from "@/components/modals/PhoneRequiredModal";
import { useAppSelector } from "@/store/hooks";
import { usePathname } from "expo-router";
import React from "react";

/**
 * Decides whether the phone-required prompt should be shown for the current
 * session. Conditions:
 *   - user is signed in
 *   - profile has finished onboarding (auth_completed)
 *   - profile.phone_number is missing
 *   - user is NOT currently inside the /(auth) flow (signup-step4 collects
 *     the phone itself, so don't double-prompt)
 */
export function PhoneRequiredGate() {
  const userId = useAppSelector((state) => state.auth.user?.id);
  const profile = useAppSelector((state) => state.profile.profile);
  const initialized = useAppSelector((state) => state.profile.initialized);
  const pathname = usePathname();

  if (!userId || !initialized || !profile) return null;
  if (!profile.auth_completed) return null;
  if (profile.phone_number) return null;
  // Avoid stacking on top of the signup flow
  if (pathname?.startsWith("/(auth)") || pathname?.includes("signup-step"))
    return null;

  return <PhoneRequiredModal visible userId={userId} />;
}

export default PhoneRequiredGate;
