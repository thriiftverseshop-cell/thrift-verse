import { AddListing } from "@/components/add-listing";
import { GuestGate } from "@/components/guest/GuestGate";
import { SellerSetupGate } from "@/components/guest/SellerSetupGate";
import { useAuth } from "@/contexts/AuthContext";
import { useTabBack } from "@/hooks/useTabBack";
import { useTourTarget } from "@/hooks/useTourTarget";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { useAppSelector } from "@/store/hooks";
import React from "react";
import { View } from "react-native";

/**
 * List an item, behind the sign-in and seller-setup gates. The closet layout
 * opens it full-screen; in Seller view it's where the Create sheet's "List a
 * product" lands.
 */
export default function ProductScreen() {
  const { isGuest } = useAuth();
  const goBack = useTabBack();
  const profile = useAppSelector((state) => state.profile.profile);
  const formRef = useTourTarget("product_form", true);

  if (isGuest) {
    return (
      <GuestGate
        title="Sign in to start selling"
        description="Create an account or sign in to list your first item on Thriftverse."
        icon="tag"
        returnTo="/(tabs)/product"
        onBack={goBack}
      />
    );
  }

  // Signed in but seller onboarding not done (e.g. a closet/buyer user) → prompt
  // them to set up selling before they can list.
  if (!isSellerOnboardingComplete(profile)) {
    return <SellerSetupGate onBack={goBack} />;
  }

  return (
    <View ref={formRef} collapsable={false} style={{ flex: 1 }}>
      <AddListing />
    </View>
  );
}
