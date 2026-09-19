import { AddListing } from "@/components/add-listing";
import { GuestGate } from "@/components/guest/GuestGate";
import { SellerSetupGate } from "@/components/guest/SellerSetupGate";
import { useAuth } from "@/contexts/AuthContext";
import { useTour } from "@/contexts/TourContext";
import { useTabBack } from "@/hooks/useTabBack";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { useAppSelector } from "@/store/hooks";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef } from "react";
import { View } from "react-native";

export default function ProductScreen() {
  const { isGuest } = useAuth();
  const goBack = useTabBack();
  const profile = useAppSelector((state) => state.profile.profile);
  const { isActive, currentStep, registerTarget, measureAndSetSpotlight } =
    useTour();
  const formRef = useRef<View>(null);

  useEffect(() => {
    registerTarget("product_form", formRef);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFocusEffect(
    useCallback(() => {
      if (isActive && currentStep?.key === "product_form") {
        measureAndSetSpotlight("product_form");
      }
    }, [isActive, currentStep, measureAndSetSpotlight]),
  );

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
