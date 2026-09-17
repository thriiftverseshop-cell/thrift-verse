import { AuthPromptModal } from "@/components/guest/AuthPromptModal";
import NotificationIcon from "@/components/icons/NotificationIcon";
import { Typography } from "@/components/ui/Typography";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Image, TouchableOpacity, View } from "react-native";
import { ViewSwitcher } from "./ViewSwitcher";
import { alpha, colors } from "@/constants/tokens";

interface HomeGreetingHeaderProps {
  name: string;
  avatarUrl?: string | null;
  unreadCount?: number;
}

export const HomeGreetingHeader: React.FC<HomeGreetingHeaderProps> = ({
  name,
  avatarUrl,
  unreadCount = 0,
}) => {
  const router = useRouter();
  const { user } = useAuth();
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);

  const handleNotifications = () => {
    if (user) {
      router.push("/notifications" as never);
    } else {
      setShowAuthPrompt(true);
    }
  };

  return (
    <View className="flex-row items-center justify-between px-5 pt-5 pb-2">
      <View className="flex-row items-center">
        <View
          className="w-12 h-12 rounded-full items-center justify-center overflow-hidden mr-3"
          style={{
            backgroundColor: alpha(colors.amber, 0.25),
            borderWidth: 2,
            borderColor: colors.amber,
          }}
        >
          {avatarUrl ? (
            <Image
              source={{ uri: avatarUrl }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="cover"
            />
          ) : (
            <Typography
              variation="h4"
              style={{ color: colors.ink, fontSize: 18 }}
            >
              {name.charAt(0).toUpperCase()}
            </Typography>
          )}
        </View>
        <View>
          <Typography
            variation="body-sm"
            style={{ color: alpha(colors.ink, 0.6), fontSize: 13 }}
          >
            Welcome back,
          </Typography>
          <Typography
            variation="h2"
            style={{ fontSize: 22, color: colors.ink }}
          >
            Hi, {name}! 👋
          </Typography>
        </View>
      </View>

      <View className="flex-row items-center">
        <ViewSwitcher />
        <TouchableOpacity
          onPress={handleNotifications}
          activeOpacity={0.8}
          className="relative p-2.5 rounded-2xl bg-white"
          style={{
            shadowColor: colors.ink,
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.05,
            shadowRadius: 6,
            elevation: 2,
            borderWidth: 1,
            borderColor: alpha(colors.ink, 0.05),
          }}
        >
          <NotificationIcon width={22} height={22} fill={colors.ink} />
          {unreadCount > 0 && (
            <View
              style={{
                position: "absolute",
                top: 6,
                right: 6,
                minWidth: 16,
                height: 16,
                borderRadius: 8,
                backgroundColor: colors.error,
                borderWidth: 1.5,
                borderColor: colors.white,
                alignItems: "center",
                justifyContent: "center",
                paddingHorizontal: 3,
              }}
            >
              <Typography
                variation="body-xs"
                style={{ color: colors.white, fontSize: 9, lineHeight: 12 }}
              >
                {unreadCount > 99 ? "99+" : unreadCount}
              </Typography>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <AuthPromptModal
        visible={showAuthPrompt}
        title="Sign in for updates"
        description="Order updates and notifications show up here once you're signed in."
        returnTo="/notifications"
        onClose={() => setShowAuthPrompt(false)}
      />
    </View>
  );
};
