// TEMPORARY preview shim — restored immediately after screenshotting.
import { AuthSheet } from "@/components/auth";
import React from "react";
import { View } from "react-native";

export default function Preview() {
  return (
    <View className="flex-1 bg-canvas">
      <AuthSheet
        visible
        onClose={() => {}}
        onEmail={() => {}}
        onGoogle={() => {}}
        onApple={() => {}}
        onGuest={() => {}}
      />
    </View>
  );
}
