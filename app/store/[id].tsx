import { PublicCloset } from "@/components/public-closet";
import { useLocalSearchParams } from "expo-router";
import React from "react";

/** Someone else's closet or store — the Flow 01 screen does the work. */
export default function PublicClosetRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PublicCloset closetId={id} />;
}
