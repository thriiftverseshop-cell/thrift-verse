import { ScopedReelPlayer } from "@/components/reel-feed";
import type { ReelScope } from "@/lib/types/reels";
import { useLocalSearchParams } from "expo-router";
import React from "react";

const SCOPES: ReelScope[] = ["for_you", "following", "user", "mine", "search"];

/** Watch one reel, in the list it came from (Flow 04 V1). */
export default function ReelRoute() {
  const { id, source, q, userId } = useLocalSearchParams<{
    id: string;
    source?: string;
    q?: string;
    userId?: string;
  }>();

  // `source` names the list the tap came from; without one this is a shared
  // link, and the player shows just this reel.
  const scope = SCOPES.find((value) => value === source);

  return (
    <ScopedReelPlayer
      reelId={id}
      scope={scope}
      query={q}
      userIds={userId ? [userId] : undefined}
    />
  );
}
