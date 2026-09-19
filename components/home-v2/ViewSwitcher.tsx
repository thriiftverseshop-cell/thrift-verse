import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { SellerSetupPromptModal } from "@/components/guest/SellerSetupPromptModal";
import CheckIcon from "@/components/icons/CheckIcon";
import HangerIcon from "@/components/icons/ClosetIcon";
import ShopIcon from "@/components/icons/StoreIcon";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { useSwitchHomeMode } from "@/hooks/useSwitchHomeMode";
import type { HomeMode } from "@/store";
import { useAppSelector } from "@/store/hooks";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { Platform, TouchableOpacity, View } from "react-native";
import { alpha, colors } from "@/constants/tokens";

const OPTIONS: {
  value: HomeMode;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    value: "buyer",
    label: "Buyer view",
    description: "Browse and shop from sellers",
    icon: <HangerIcon width={20} height={20} color={colors.ink} />,
  },
  {
    value: "seller",
    label: "Seller view",
    description: "Manage your store and orders",
    icon: <ShopIcon width={20} height={20} color={colors.ink} />,
  },
];

/**
 * Compact mode chip rendered in the dashboard header. Shows the active view
 * with a chevron; opens a select-box style bottom sheet (matching the app's
 * Select component) to switch between buyer and seller view.
 */
export const ViewSwitcher: React.FC = () => {
  const switchHomeMode = useSwitchHomeMode();
  const { user } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  const [open, setOpen] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [showSellerSetup, setShowSellerSetup] = useState(false);

  // Guests have no seller account — the only reason to use the switcher is to
  // become a seller, so prompt them to sign in instead of opening the sheet.
  const handlePress = () => {
    if (user) {
      setOpen(true);
    } else {
      setShowAuthPrompt(true);
    }
  };

  // Fall back to the buyer option when no mode is set yet (guests/new users),
  // so the chip label matches the buyer marketplace they're actually viewing.
  const active = OPTIONS.find((o) => o.value === homeMode) ?? OPTIONS[0];

  const handleSelect = (mode: HomeMode) => {
    if (Platform.OS === "ios") {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    // Switching to seller view requires a completed seller profile. Prompt the
    // user to finish seller setup instead of dropping them into an empty/locked
    // seller dashboard.
    if (mode === "seller" && !isSellerOnboardingComplete(profile)) {
      setOpen(false);
      setShowSellerSetup(true);
      return;
    }
    // Buyer view swaps the whole app to the Flow 01 layout and lands on Home.
    if (mode !== homeMode) {
      switchHomeMode(mode);
    }
    setOpen(false);
  };

  return (
    <>
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={`Switch view, currently ${active.label}`}
        style={{
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 10,
          paddingVertical: 8,
          borderRadius: 14,
          backgroundColor: colors.white,
          borderWidth: 1,
          borderColor: alpha(colors.ink, 0.08),
          marginRight: 8,
          shadowColor: colors.ink,
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.05,
          shadowRadius: 6,
          elevation: 2,
        }}
      >
        {active.icon}
        <Typography
          variation="label"
          style={{
            color: colors.ink,
            fontSize: 12,
            fontWeight: "600",
            marginLeft: 6,
            marginRight: 4,
          }}
        >
          {active.value === "buyer" ? "Buyer" : "Seller"}
        </Typography>
        <Chevron open={open} />
      </TouchableOpacity>

      {/* The app's BottomSheet, so it moves and dims like every other sheet. */}
      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Switch view">
        {/* Options */}
        <View>
          {OPTIONS.map((opt) => {
            const isActive = opt.value === homeMode;
            return (
              <TouchableOpacity
                key={opt.value}
                onPress={() => handleSelect(opt.value)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  paddingHorizontal: 14,
                  paddingVertical: 14,
                  borderRadius: 14,
                  marginVertical: 4,
                  backgroundColor: isActive
                    ? alpha(colors.amber, 0.15)
                    : "transparent",
                }}
              >
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: alpha(colors.amber, 0.18),
                    alignItems: "center",
                    justifyContent: "center",
                    marginRight: 12,
                  }}
                >
                  {opt.icon}
                </View>
                <View style={{ flex: 1 }}>
                  <Typography
                    variation="label"
                    style={{
                      color: colors.ink,
                      fontSize: 15,
                      fontWeight: "600",
                    }}
                  >
                    {opt.label}
                  </Typography>
                  <Typography
                    variation="body-xs"
                    style={{
                      color: alpha(colors.ink, 0.55),
                      fontSize: 12,
                      marginTop: 2,
                    }}
                  >
                    {opt.description}
                  </Typography>
                </View>
                {isActive && (
                  <CheckIcon width={18} height={18} color={colors.ink} />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </BottomSheet>

      <AuthPromptModal
        visible={showAuthPrompt}
        title="Sign in to start selling"
        description="Open your store and switch to seller view once you're signed in."
        returnTo="/(tabs)/home"
        onClose={() => setShowAuthPrompt(false)}
      />

      <SellerSetupPromptModal
        visible={showSellerSetup}
        onClose={() => setShowSellerSetup(false)}
      />
    </>
  );
};

const Chevron: React.FC<{ open: boolean }> = ({ open }) => (
  <View
    style={{
      transform: [{ rotate: open ? "180deg" : "0deg" }],
    }}
  >
    <View
      style={{
        width: 0,
        height: 0,
        borderLeftWidth: 4,
        borderRightWidth: 4,
        borderTopWidth: 5,
        borderLeftColor: "transparent",
        borderRightColor: "transparent",
        borderTopColor: colors.ink,
      }}
    />
  </View>
);

export default ViewSwitcher;
