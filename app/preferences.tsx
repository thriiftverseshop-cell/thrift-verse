import { ShoppingPicksScreen } from "@/components/shopping-picks";
import { useRouter } from "expo-router";
import React from "react";

/** Settings › Shopping picks. Home edits the same picks in a sheet (ShoppingPicksSheet). */
export default function PreferencesScreen() {
  const router = useRouter();
  const done = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  };
  return <ShoppingPicksScreen onDone={done} />;
}
