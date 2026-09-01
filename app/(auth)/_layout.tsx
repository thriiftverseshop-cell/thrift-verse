import { Stack } from "expo-router";
import { colors } from "@/constants/tokens";

export default function AuthLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.canvas },
      }}
    >
      <Stack.Screen name="welcome" />
      <Stack.Screen name="signin" />
      <Stack.Screen name="signup" />
      <Stack.Screen name="forgot-password" />
      <Stack.Screen name="forgot-password-verification" />
      <Stack.Screen name="forgot-password-change" />
      <Stack.Screen name="google-profile-setup" />
      <Stack.Screen
        name="signup-success"
        options={{ contentStyle: { backgroundColor: colors.white } }}
      />
    </Stack>
  );
}
