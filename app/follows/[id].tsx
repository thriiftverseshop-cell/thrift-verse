import { FollowListScreen } from "@/components/follow-list";
import { useLocalSearchParams } from "expo-router";
import React from "react";

/** Followers and Following for one account — `?kind=following` opens on that tab. */
export default function FollowsRoute() {
  const { id, kind, handle } = useLocalSearchParams<{ id: string; kind?: string; handle?: string }>();
  return <FollowListScreen userId={id} kind={kind === "following" ? "following" : "followers"} handle={handle} />;
}
