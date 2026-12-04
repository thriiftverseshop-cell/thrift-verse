import { BlurModal } from "@/components/ui/BlurModal";
import { Button } from "@/components/ui/Button";
import { radius } from "@/constants/tokens";
import { useAuth } from "@/contexts/AuthContext";
import { useTour } from "@/contexts/TourContext";
import { Events, track } from "@/lib/analytics/events";
import { setReturnTo } from "@/lib/auth-return";
import { holdHomeOverlayWhenFree, releaseHomeOverlay } from "@/lib/home-overlay";
import { supabase } from "@/lib/supabase";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";

interface Popup {
  slug: string;
  imageUrl: string;
}

/** Once per app open — coming back to Home doesn't reopen it. */
let shownThisLaunch = false;

/**
 * The running campaign's popup image (admin → Campaigns → Popup image), shown
 * when Home opens. Tapping it opens the campaign; a guest signs in first and
 * lands on the campaign after.
 */
export function CampaignPopup() {
  const router = useRouter();
  const { user } = useAuth();
  const { isActive: tourActive } = useTour();
  const { width } = useWindowDimensions();
  const [popup, setPopup] = useState<Popup | null>(null);
  const [ratio, setRatio] = useState(4 / 5);

  useEffect(() => {
    if (shownThisLaunch || tourActive) return;
    let active = true;
    let cancelWait = () => {};
    supabase.rpc("get_campaign_popup").then(({ data }) => {
      const row = (data as { slug: string; popup_image_url: string }[] | null)?.[0];
      if (!active || !row || shownThisLaunch) return;
      // Waits out the first picks ask — two Modals at once freeze Home on iOS.
      cancelWait = holdHomeOverlayWhenFree(() => {
        shownThisLaunch = true;
        setPopup({ slug: row.slug, imageUrl: row.popup_image_url });
        track(Events.CAMPAIGN_POPUP_SHOWN);
      });
    });
    return () => {
      active = false;
      cancelWait();
    };
  }, [tourActive]);

  const close = () => {
    setPopup(null);
    releaseHomeOverlay();
  };

  const open = () => {
    if (!popup) return;
    const path = `/campaign/${popup.slug}?src=popup`;
    track(Events.CAMPAIGN_POPUP_CLICKED);
    close();
    if (user) {
      router.push(path as never);
    } else {
      setReturnTo(path);
      router.push("/(auth)/signin?reason=guest" as never);
    }
  };

  const imageWidth = Math.min(width - 48, 420);

  return (
    // BlurModal draws the close button at the screen's top right.
    <BlurModal visible={!!popup} onDismiss={close}>
      {popup ? (
        <View style={[styles.stack, { width: imageWidth }]}>
          <Pressable onPress={open} accessibilityRole="button" accessibilityLabel="Open the campaign">
            <Image
              source={{ uri: popup.imageUrl }}
              style={[styles.image, { width: imageWidth, height: imageWidth / ratio }]}
              contentFit="cover"
              onLoad={(e) => setRatio(e.source.width / e.source.height)}
            />
          </Pressable>
          {/* Amber, not the default ink: ink would vanish on the dark backdrop. */}
          <Button label="Participate now" variant="accent" size="hero" fullWidth onPress={open} />
        </View>
      ) : null}
    </BlurModal>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 16 },
  image: { borderRadius: radius.gallery, maxHeight: 500 },
});
