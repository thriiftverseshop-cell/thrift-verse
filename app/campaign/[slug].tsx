import { CampaignPageScreen } from "@/components/campaign";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";

/** A campaign, opened from its poster (`?src=` names the poster). */
export default function CampaignRoute() {
  const router = useRouter();
  const { slug, src } = useLocalSearchParams<{ slug: string; src?: string }>();
  const back = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/home");
  };
  return <CampaignPageScreen slug={slug ?? ""} source={src ? src.slice(0, 120) : null} onBack={back} />;
}
