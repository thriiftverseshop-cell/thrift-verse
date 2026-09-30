import { ReelDetailsScreen } from "@/components/reel-details";
import { useLocalSearchParams } from "expo-router";
import React from "react";

/** The owner's reel page: stats, tagged items, edit, hide, delete (Flow 04 O2). */
export default function ReelDetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ReelDetailsScreen reelId={id} />;
}
