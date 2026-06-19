import { PhoneRequiredModal } from "@/components/modals/PhoneRequiredModal";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { useAppSelector } from "@/store/hooks";
import { usePathname } from "expo-router";
import React from "react";

/**
 * Decides whether the phone-required prompt should be shown for the current
 * session. The phone number is part of SELLER setup (signup-step4), so we only
 * prompt sellers who have completed seller onboarding but are still missing a
 * phone (e.g. legacy accounts). Buyers / closet users who haven't set up selling
 * are never nagged. Conditions:
 *   - user is signed in
 *   - seller onboarding is complete
 *   - profile.phone_number is missing
 *   - user is NOT currently inside the /(auth) flow (the seller forms collect
 *     the phone themselves, so don't double-prompt)
 */
export function PhoneRequiredGate() {
  const userId = useAppSelector((state) => state.auth.user?.id);
  const profile = useAppSelector((state) => state.profile.profile);
  const initialized = useAppSelector((state) => state.profile.initialized);
  const pathname = usePathname();

  if (!userId || !initialized || !profile) return null;
  if (!isSellerOnboardingComplete(profile)) return null;
  if (profile.phone_number) return null;
  // Avoid stacking on top of the signup flow
  if (pathname?.startsWith("/(auth)") || pathname?.includes("signup-step"))
    return null;

  return <PhoneRequiredModal visible userId={userId} />;
}

export default PhoneRequiredGate;
