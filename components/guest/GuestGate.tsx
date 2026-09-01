import { LockIcon } from "@/components/icons";
import { Button } from "@/components/ui/Button";
import { Typography } from "@/components/ui/Typography";
import { useRouter } from "expo-router";
import React from "react";
import { View } from "react-native";
import { colors } from "@/constants/tokens";

interface GuestGateProps {
  /** Headline, e.g. "Sign in to view your orders". */
  title: string;
  /** Supporting line explaining what they unlock by signing in. */
  description: string;
  /** Optional custom icon; defaults to a lock. */
  icon?: React.ReactNode;
}

/**
 * Full-screen prompt shown in place of an account-only screen when the app is
 * in guest mode. Routes to sign-in, where the user can also reach sign-up.
 */
export function GuestGate({ title, description, icon }: GuestGateProps) {
  const router = useRouter();

  return (
    <View
      className="flex-1 items-center justify-center px-8"
      style={{ backgroundColor: colors.canvas }}
    >
      <View className="w-16 h-16 rounded-full items-center justify-center bg-brand-beige mb-5">
        {icon ?? <LockIcon width={28} height={28} color={colors.ink} />}
      </View>

      <Typography
        variation="h3"
        className="text-brand-espresso text-center mb-2"
      >
        {title}
      </Typography>
      <Typography
        variation="body-sm"
        className="text-slate-500 text-center mb-8"
      >
        {description}
      </Typography>

      <View className="w-full gap-3">
        <Button
          label="Sign In"
          variant="primary"
          fullWidth
          onPress={() => router.push("/(auth)/signin?reason=guest")}
        />
        <Button
          label="Create Account"
          variant="secondary"
          fullWidth
          onPress={() => router.push("/(auth)/signup" as any)}
        />
      </View>
    </View>
  );
}
