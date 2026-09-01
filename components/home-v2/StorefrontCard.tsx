import CopyIcon from "@/components/icons/CopyIcon";
import QRCodeIcon from "@/components/icons/QRCodeIcon";
import StoreIcon from "@/components/icons/StoreIcon";
import { InfoTooltip } from "@/components/ui/InfoTooltip";
import { Typography } from "@/components/ui/Typography";
import { useToast } from "@/contexts/ToastContext";
import * as Clipboard from "expo-clipboard";
import * as WebBrowser from "expo-web-browser";
import React, { useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { StoreQRModal } from "./StoreQRModal";
import { alpha, colors } from "@/constants/tokens";

interface StorefrontCardProps {
  storeUsername: string;
  /** Optional display name to show on the QR code (defaults to the username) */
  storeName?: string;
}

export const StorefrontCard: React.FC<StorefrontCardProps> = ({
  storeUsername,
  storeName,
}) => {
  const [qrVisible, setQrVisible] = useState(false);
  const toast = useToast();

  const fullUrl = `https://${storeUsername}.thriftverse.shop`;
  const displayUrl = `${storeUsername}.thriftverse.shop`;

  const handleCopyUrl = async () => {
    await Clipboard.setStringAsync(fullUrl);
    toast.success("Store URL copied to clipboard!");
  };

  const handleVisitStore = async () => {
    await WebBrowser.openBrowserAsync(fullUrl);
  };

  return (
    <>
      <View className="mx-5 mt-4">
        <View
          className="bg-white p-5 rounded-2xl"
          style={{
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.05,
            shadowRadius: 8,
            elevation: 3,
            borderWidth: 1,
            borderColor: alpha(colors.ink, 0.05),
          }}
        >
          <View className="flex-row items-start justify-between mb-4">
            <View className="flex-1 pr-3">
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Typography
                  variation="h4"
                  style={{ fontSize: 18, color: colors.ink }}
                >
                  Your Storefront
                </Typography>
                <InfoTooltip
                  title="Storefront URL"
                  description="Your unique store link. Add it to your social media bio for seamless, automated customer orders and real-time inventory checking."
                  size={20}
                  accessibilityLabel="About your storefront URL"
                />
              </View>
              <TouchableOpacity
                onPress={handleCopyUrl}
                activeOpacity={0.6}
                accessibilityLabel="Copy store URL"
                style={{ flexDirection: "row", alignItems: "center", marginTop: 2, gap: 6, alignSelf: "flex-start" }}
              >
                <Typography
                  variation="body-sm"
                  numberOfLines={1}
                  style={{
                    color: alpha(colors.ink, 0.6),
                    fontSize: 13,
                    fontStyle: "italic",
                    flexShrink: 1,
                  }}
                >
                  {displayUrl}
                </Typography>
                <CopyIcon
                  width={13}
                  height={13}
                  color={alpha(colors.ink, 0.45)}
                />
              </TouchableOpacity>
            </View>
            <View
              className="p-2 rounded-lg"
              style={{ backgroundColor: alpha(colors.ink, 0.05) }}
            >
              <StoreIcon width={22} height={22} />
            </View>
          </View>

          <View className="flex-row" style={{ gap: 8 }}>
            <TouchableOpacity
              onPress={handleVisitStore}
              activeOpacity={0.85}
              accessibilityLabel="Visit store"
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl"
              style={{ backgroundColor: colors.ink }}
            >
              <Typography
                variation="label"
                style={{ color: colors.white, fontSize: 14 }}
              >
                Visit Store
              </Typography>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setQrVisible(true)}
              activeOpacity={0.85}
              accessibilityLabel="Show store QR code"
              className="px-4 items-center justify-center rounded-xl"
              style={{ backgroundColor: alpha(colors.ink, 0.08) }}
            >
              <QRCodeIcon width={22} height={22} />
            </TouchableOpacity>
          </View>
        </View>
      </View>

      <StoreQRModal
        visible={qrVisible}
        onClose={() => setQrVisible(false)}
        storeUrl={fullUrl}
        displayUrl={displayUrl}
        storeName={storeName || storeUsername}
      />
    </>
  );
};
