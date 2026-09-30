import { SkeletonLoader } from "@/components/atoms/SkeletonLoader";
import { radius } from "@/constants/tokens";
import React from "react";
import { REEL_THUMB_HEIGHT, REEL_THUMB_WIDTH } from "./ReelThumbCard";

/** Loading placeholder with ReelThumbCard's footprint. */
export function ReelThumbCardSkeleton() {
  return <SkeletonLoader width={REEL_THUMB_WIDTH} height={REEL_THUMB_HEIGHT} borderRadius={radius.img} />;
}
