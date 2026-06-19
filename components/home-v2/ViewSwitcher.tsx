import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import { SellerSetupPromptModal } from "@/components/guest/SellerSetupPromptModal";
import CheckIcon from "@/components/icons/CheckIcon";
import HangerIcon from "@/components/icons/ClosetIcon";
import ShopIcon from "@/components/icons/StoreIcon";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { isSellerOnboardingComplete } from "@/lib/onboarding";
import { setHomeMode, type HomeMode } from "@/store";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";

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
    icon: <HangerIcon width={20} height={20} color="#3B2F2F" />,
  },
  {
    value: "seller",
    label: "Seller view",
    description: "Manage your store and orders",
    icon: <ShopIcon width={20} height={20} color="#3B2F2F" />,
  },
];

/**
 * Compact mode chip rendered in the dashboard header. Shows the active view
 * with a chevron; opens a dropdown of options anchored just below the chip.
 */
export const ViewSwitcher: React.FC = () => {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const profile = useAppSelector((state) => state.profile.profile);
  const homeMode = useAppSelector((state) => state.ui.homeMode);
  const [open, setOpen] = useState(false);
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [showSellerSetup, setShowSellerSetup] = useState(false);

  // Guests have no seller account — the only reason to use the switcher is to
  // become a seller, so prompt them to sign in instead of opening the dropdown.
  const handlePress = () => {
    if (user) {
      setOpen(true);
    } else {
      setShowAuthPrompt(true);
    }
  };

  const active = OPTIONS.find((o) => o.value === homeMode) ?? OPTIONS[1];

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
    if (mode !== homeMode) {
      dispatch(setHomeMode(mode));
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
          backgroundColor: "#FFFFFF",
          borderWidth: 1,
          borderColor: "rgba(59,47,47,0.08)",
          marginRight: 8,
          shadowColor: "#000",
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
            color: "#3B2F2F",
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

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
        statusBarTranslucent
      >
        {/* Tap-outside backdrop */}
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => setOpen(false)}
        >
          <View
            style={{
              position: "absolute",
              top: 90,
              right: 16,
              width: 240,
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              paddingVertical: 6,
              borderWidth: 1,
              borderColor: "rgba(59,47,47,0.08)",
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.12,
              shadowRadius: 16,
              elevation: 8,
            }}
          >
            {OPTIONS.map((opt) => {
              const isActive = opt.value === homeMode;
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => handleSelect(opt.value)}
                  activeOpacity={0.7}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    paddingHorizontal: 14,
                    paddingVertical: 12,
                  }}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 10,
                      backgroundColor: "rgba(212,163,115,0.18)",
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
                        color: "#3B2F2F",
                        fontSize: 14,
                        fontWeight: "600",
                      }}
                    >
                      {opt.label}
                    </Typography>
                    <Typography
                      variation="body-xs"
                      style={{
                        color: "rgba(59,47,47,0.55)",
                        fontSize: 11,
                        marginTop: 2,
                      }}
                    >
                      {opt.description}
                    </Typography>
                  </View>
                  {isActive && (
                    <CheckIcon width={16} height={16} color="#3B2F2F" />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      <AuthPromptModal
        visible={showAuthPrompt}
        title="Sign in to start selling"
        description="Create an account or sign in to open your store and switch to seller view."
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
        borderTopColor: "#3B2F2F",
      }}
    />
  </View>
);

export default ViewSwitcher;
