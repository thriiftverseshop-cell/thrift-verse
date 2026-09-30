import { ReelCreateScreen } from "@/components/reel-create";
import { useLocalSearchParams } from "expo-router";
import React from "react";

/**
 * Post a reel (Flow 04 R5–R7c). The video was chosen before this screen
 * opened — useReelPicker hands it over as params, so the gallery never has to
 * open on top of a freshly pushed modal.
 */
export default function NewReelRoute() {
  const { uri, duration, fileSize } = useLocalSearchParams<{
    uri?: string;
    duration?: string;
    fileSize?: string;
  }>();

  const video = uri
    ? {
        uri,
        duration: Number(duration ?? 0) || 0,
        fileSize: Number(fileSize ?? 0) || 0,
      }
    : null;

  return <ReelCreateScreen video={video} />;
}
