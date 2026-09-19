import { ReelEditScreen } from "@/components/reel-details";
import { useLocalSearchParams } from "expo-router";
import React from "react";

/** Edit a reel's caption and tagged items (Flow 04 O3). */
export default function ReelEditRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReelEditScreen reelId={id} />;
}
